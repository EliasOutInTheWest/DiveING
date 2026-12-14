-- =====================================================
-- DiveING Plus perks. Run AFTER subscription.sql (and progress.sql, activities.sql).
-- Safe to run more than once.
--
--   free (registered) .. 10 uploads (photos + videos) per month, up to 3 medals shown
--   Plus / admin ....... unlimited uploads, bigger videos (app), feed boost x1.35,
--                        +25% XP, 6 medals shown, gold frame, private logbook
--
-- When Plus ends, only the posts made WHILE Plus was active are deleted after 30 days.
-- Posts made within the free monthly limit stay.
-- =====================================================

-- ---------- 1) who is Plus? ----------
create or replace function public.is_plus_user(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admins a where a.user_id = p_user)
      or exists (select 1 from public.subscriptions s
                  where s.user_id = p_user and public.status_has_access(s.status));
$$;
revoke all on function public.is_plus_user(uuid) from public;
grant execute on function public.is_plus_user(uuid) to anon, authenticated;

-- which of these people are Plus? (for the gold frame; one request for a whole list)
create or replace function public.plus_ids(p_ids uuid[])
returns uuid[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(array_agg(i), '{}') from (
    select distinct u as i from unnest(coalesce(p_ids, '{}')) as u
     where public.is_plus_user(u)
     limit 200
  ) q;
$$;
revoke all on function public.plus_ids(uuid[]) from public;
grant execute on function public.plus_ids(uuid[]) to anon, authenticated;

-- ---------- 2) monthly upload limit ----------
-- a log, so that deleting a post does not give the upload back
create table if not exists public.media_upload_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists media_upload_log_user_idx on public.media_upload_log (user_id, created_at desc);
alter table public.media_upload_log enable row level security;
revoke all on public.media_upload_log from anon, authenticated;

-- uploads that were made before this update count too (so nobody gets a fresh start by surprise)
insert into public.media_upload_log (user_id, created_at)
select m.user_id, m.created_at from public.media m
 where not exists (select 1 from public.media_upload_log);

alter table public.media add column if not exists posted_with_plus boolean not null default false;

create or replace function public.media_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- real subscribers only: admins are never purged
  new.posted_with_plus := exists (select 1 from public.subscriptions s
                                   where s.user_id = new.user_id and public.status_has_access(s.status))
                          and not exists (select 1 from public.admins a where a.user_id = new.user_id);
  insert into public.media_upload_log (user_id) values (new.user_id);
  return new;
end;
$$;
drop trigger if exists media_before_insert_trg on public.media;
create trigger media_before_insert_trg before insert on public.media
  for each row execute function public.media_before_insert();

-- posts made while a subscription existed (before this update) are Plus posts
update public.media m set posted_with_plus = true
 where exists (select 1 from public.subscriptions s where s.user_id = m.user_id)
   and not exists (select 1 from public.admins a where a.user_id = m.user_id);

create or replace function public.media_quota()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  lim int := 10;
  used int;
  unl boolean;
  month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
begin
  if uid is null then
    return jsonb_build_object('limit', 0, 'used', 0, 'remaining', 0, 'unlimited', false);
  end if;
  unl := public.is_plus_user(uid);
  select count(*)::int into used from public.media_upload_log l
   where l.user_id = uid and l.created_at >= month_start;
  return jsonb_build_object(
    'limit', lim, 'used', used,
    'remaining', case when unl then null else greatest(lim - used, 0) end,
    'unlimited', unl,
    'resets_at', month_start + interval '1 month'
  );
end;
$$;
revoke all on function public.media_quota() from public, anon;
grant execute on function public.media_quota() to authenticated;

create or replace function public.can_upload_media()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_plus_user((select auth.uid()))
      or (select count(*) from public.media_upload_log l
           where l.user_id = (select auth.uid())
             and l.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc') < 10;
$$;
revoke all on function public.can_upload_media() from public, anon;
grant execute on function public.can_upload_media() to authenticated;

-- uploading: registered + (Plus or still under the free limit)
drop policy if exists "insert own media" on public.media;
create policy "insert own media" on public.media
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_verified()
    and public.can_upload_media()
    and storage_path like (select auth.uid())::text || '/%'
    and (poster_path is null or poster_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "spot photos upload" on storage.objects;
create policy "spot photos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
    and public.can_upload_media()
  );

drop policy if exists "spot videos upload" on storage.objects;
create policy "spot videos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
    and public.can_upload_media()
  );

-- bigger videos for Plus: the bucket allows up to 200 MB, the app limits free users to 50 MB / 60 s.
-- NOTE: Supabase Free plans cap every upload at 50 MB. For 200 MB videos the project needs the Pro plan.
update storage.buckets set file_size_limit = 209715200 where id = 'spot-videos';

-- ---------- 3) 30-day clean-up now only touches Plus posts ----------
create or replace function public.users_due_for_purge(p_limit int default 20)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.user_id
    from public.subscriptions s
   where s.ended_at is not null
     and s.ended_at < now() - interval '30 days'
     and not public.status_has_access(s.status)
     and exists (select 1 from public.media m where m.user_id = s.user_id and m.posted_with_plus)
     and not exists (select 1 from public.admins a where a.user_id = s.user_id)
   order by s.ended_at
   limit greatest(p_limit, 1);
$$;
revoke all on function public.users_due_for_purge(int) from public, anon, authenticated;
grant execute on function public.users_due_for_purge(int) to service_role;

create or replace function public.plus_media_for_purge(p_user uuid)
returns table (id uuid, type text, storage_path text, poster_path text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select m.id, m.type, m.storage_path, m.poster_path
    from public.media m
   where m.user_id = p_user and m.posted_with_plus
   limit 200;
$$;
revoke all on function public.plus_media_for_purge(uuid) from public, anon, authenticated;
grant execute on function public.plus_media_for_purge(uuid) to service_role;

-- ---------- 4) medal slots: 3 free, 6 Plus ----------
create or replace function public.profiles_showcase_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int := coalesce(array_length(new.showcase, 1), 0);
  max_slots int := case when public.is_plus_user(new.id) then 6 else 3 end;
begin
  if tg_op = 'UPDATE' and new.showcase is not distinct from old.showcase then
    return new;
  end if;
  if n > max_slots then
    raise exception 'You can show at most % achievements (DiveING Plus: 6).', max_slots;
  end if;
  if (select count(distinct c) from unnest(new.showcase) as c) <> n then
    raise exception 'Each achievement can only be shown once.';
  end if;
  if exists (
    select 1 from unnest(new.showcase) as c
     where not exists (select 1 from public.user_achievements a where a.user_id = new.id and a.code = c)
  ) then
    raise exception 'You can only show achievements you have earned.';
  end if;
  return new;
end;
$$;

-- ---------- 5) XP: +25% while Plus ----------
create or replace function public.get_progress(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  c jsonb := public.progress_counts(p_user);
  base int;
  bonus int;
  total int;
  lvl int;
  ach jsonb;
  show text[];
  boost int;
begin
  base := (c->>'spots')::int * 50 + (c->>'reviews')::int * 20 + (c->>'photos')::int * 10
        + (c->>'videos')::int * 25 + (c->>'followers')::int * 5 + (c->>'likes')::int * 2;

  select coalesce(sum(d.bonus_xp), 0)::int,
         coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'earned_at', a.earned_at) order by a.earned_at), '[]'::jsonb)
    into bonus, ach
    from public.user_achievements a
    join public.achievement_defs d on d.code = a.code
   where a.user_id = p_user;

  select coalesce(p.showcase, '{}') into show from public.profiles p where p.id = p_user;

  -- only as many medals as the plan allows (a lapsed Plus keeps its picks, but shows the first 3)
  show := (coalesce(show, '{}'::text[]))[1 : case when public.is_plus_user(p_user) then 6 else 3 end];

  boost := case when public.is_plus_user(p_user) then round(base * 0.25)::int else 0 end;
  total := base + boost + bonus;
  lvl := public.level_for_xp(total);

  return jsonb_build_object(
    'xp', total,
    'plus_boost_xp', boost,
    'plus', public.is_plus_user(p_user),
    'showcase_slots', case when public.is_plus_user(p_user) then 6 else 3 end,
    'level', lvl,
    'level_start_xp', public.level_start_xp(lvl),
    'next_level_xp', public.level_start_xp(lvl + 1),
    'counts', c,
    'achievements', ach,
    'showcase', to_jsonb(coalesce(show, '{}'::text[]))
  );
end;
$$;

-- ---------- 6) feed: Plus posts rank 35% higher ----------
-- (the old signature is replaced in place, same as in activities.sql)
drop function if exists public.get_feed(text, int, uuid[], text[]);
create or replace function public.get_feed(
  p_mode text default 'foryou',
  p_limit int default 12,
  p_exclude uuid[] default '{}',
  p_activities text[] default null
)
returns table (
  id uuid,
  user_id uuid,
  spot_id uuid,
  type text,
  storage_path text,
  poster_path text,
  duration_s int,
  caption text,
  created_at timestamptz,
  username text,
  cert_level text,
  spot_name text,
  spot_country text,
  spot_activity text,
  like_count bigint,
  liked boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as uid
  ),
  mine as (
    select me.uid, p.cert_level as lvl
    from me
    left join public.profiles p on p.id = me.uid
  ),
  fav_countries as (
    select distinct s.country_code
    from public.spot_likes sl
    join public.spots s on s.id = sl.spot_id
    join mine on mine.uid = sl.user_id
    where s.country_code is not null
  ),
  cand as (
    select
      m.id, m.user_id, m.spot_id, m.type, m.storage_path, m.poster_path,
      m.duration_s, m.caption, m.created_at,
      pr.username, pr.cert_level,
      s.name as spot_name, s.country_code as spot_country, s.level as spot_level, s.activity as spot_activity,
      (select count(*) from public.media_likes l where l.media_id = m.id) as like_count,
      exists (
        select 1 from public.media_likes l, mine
        where l.media_id = m.id and l.user_id = mine.uid
      ) as liked,
      exists (
        select 1 from public.spot_likes sl, mine
        where sl.spot_id = m.spot_id and sl.user_id = mine.uid
      ) as spot_liked,
      exists (
        select 1 from public.subscriptions ps
        where ps.user_id = m.user_id and public.status_has_access(ps.status)
      ) as author_plus,
      exists (
        select 1 from public.media_views v, mine
        where v.media_id = m.id and v.user_id = mine.uid
      ) as seen
    from public.media m
    join public.profiles pr on pr.id = m.user_id
    join public.spots s on s.id = m.spot_id
    where m.id <> all (coalesce(p_exclude, '{}'))
      and (p_activities is null or cardinality(p_activities) = 0 or s.activity = any (p_activities))
      and (select count(*) from public.media_reports r where r.media_id = m.id) < 3
  ),
  scored as (
    select
      c.*,
      (
        (1 + 2 * ln(1 + c.like_count::float8))
        * (0.15 + 0.85 * exp(-(extract(epoch from (now() - c.created_at))::float8 / 86400.0) / 10.0))
        * (1
            + case when c.spot_liked then 0.6 else 0 end
            + case when c.spot_country is not null
                    and c.spot_country in (select fc.country_code from fav_countries fc)
                   then 0.25 else 0 end)
        * case
            when c.spot_activity = 'diving' and c.spot_level = 'beginner'
                 and (mine.lvl is null or mine.lvl in ('not_certified', 'open_water')) then 1.3
            when c.spot_activity = 'diving' and c.spot_level in ('intermediate', 'advanced')
                 and mine.lvl in ('advanced_open_water', 'rescue', 'divemaster', 'instructor') then 1.2
            else 1
          end
        * case when c.seen then 0.25 else 1 end
        * case when c.author_plus then 1.35 else 1 end   -- DiveING Plus boost
        * case when c.user_id = mine.uid then 0.5 else 1 end
        * case when c.type = 'video' then 1.15 else 1 end
        * (0.9 + 0.2 * ((abs(hashtext(c.id::text || current_date::text || coalesce(mine.uid::text, ''))::bigint) % 1000) / 1000.0))
      )::float8 as score
    from cand c
    cross join mine
  )
  select
    sc.id, sc.user_id, sc.spot_id, sc.type, sc.storage_path, sc.poster_path,
    sc.duration_s, sc.caption, sc.created_at,
    sc.username, sc.cert_level, sc.spot_name, sc.spot_country, sc.spot_activity,
    sc.like_count, sc.liked
  from scored sc
  order by
    case when p_mode = 'newest' then extract(epoch from sc.created_at)::float8 else sc.score end desc,
    sc.id
  limit least(greatest(coalesce(p_limit, 12), 1), 30);
$$;
revoke all on function public.get_feed(text, int, uuid[], text[]) from public;
grant execute on function public.get_feed(text, int, uuid[], text[]) to anon, authenticated;

-- ---------- 7) logbook (private, Plus can add entries; everyone keeps reading their own) ----------
create table if not exists public.logbook_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  entry_date date not null default current_date,
  activity text not null default 'diving',
  title text not null check (char_length(title) between 1 and 80),
  place text check (place is null or char_length(place) <= 120),
  spot_id uuid references public.spots(id) on delete set null,
  depth_m numeric(5,1) check (depth_m is null or (depth_m >= 0 and depth_m <= 400)),
  duration_min int check (duration_min is null or (duration_min >= 0 and duration_min <= 2000)),
  distance_km numeric(7,2) check (distance_km is null or (distance_km >= 0 and distance_km <= 5000)),
  buddy text check (buddy is null or char_length(buddy) <= 80),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists logbook_user_idx on public.logbook_entries (user_id, entry_date desc, created_at desc);
alter table public.logbook_entries enable row level security;

drop policy if exists "read own logbook" on public.logbook_entries;
create policy "read own logbook" on public.logbook_entries
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "add logbook entry" on public.logbook_entries;
create policy "add logbook entry" on public.logbook_entries
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified() and public.is_plus_user((select auth.uid())));

drop policy if exists "edit own logbook" on public.logbook_entries;
create policy "edit own logbook" on public.logbook_entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "delete own logbook" on public.logbook_entries;
create policy "delete own logbook" on public.logbook_entries
  for delete to authenticated using (user_id = (select auth.uid()));

-- a limit so nobody fills the table by accident
create or replace function public.logbook_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if (select count(*) from public.logbook_entries e where e.user_id = new.user_id) >= 5000 then
    raise exception 'Your logbook is full (5000 entries).';
  end if;
  return new;
end;
$$;
drop trigger if exists logbook_limit_trg on public.logbook_entries;
create trigger logbook_limit_trg before insert on public.logbook_entries
  for each row execute function public.logbook_limit();

-- the rest of the app: everything above only needs run once
