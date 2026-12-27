-- =====================================================
-- DiveING: brings a running project up to date with ONE file
-- Paste everything into Supabase > SQL Editor > New query > Run
--
-- It checks which of the older updates are missing and adds only those, then installs the newest ones
-- (approval by an admin, posts without an account, likes on reviews, 24 activities).
-- Nothing is deleted. Safe to run more than once. If something fails, nothing at all is changed.
-- Made by database/tools/make-update.mjs, do not edit by hand.
-- =====================================================
begin;

-- ---------- 14-progress.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.achievement_defs') is null then
    execute $file14$
-- =====================================================
-- DiveING: XP, levels and achievements
-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Needs all earlier SQL files (schema, roles, photos-profile, likes-filters, social).
--
-- How it works
--  * XP is calculated from what really exists in the database:
--      spot 50 | review 20 | photo 10 | video 25 | follower 5 | like on your post 2
--    plus a bonus for every achievement you unlock.
--    Delete your post and its XP goes away again, so XP cannot be farmed by repeating.
--  * Achievements are saved the moment they are earned and stay.
--  * Nobody can write XP or achievements from the browser. Only the function
--    sync_progress() does, and it only looks at the real data of the logged-in user.
-- =====================================================

-- ---------- 1) the list of achievements (change numbers here any time) ----------
create table if not exists public.achievement_defs (
  code text primary key,          -- e.g. 'spots_3'
  track text not null,            -- spots | reviews | photos | videos | followers | likes
  tier int not null check (tier between 0 and 5), -- 0 first, 1 bronze, 2 silver, 3 gold, 4 diamond, 5 emerald
  threshold int not null check (threshold > 0),
  bonus_xp int not null check (bonus_xp >= 0)
);

alter table public.achievement_defs enable row level security;
drop policy if exists "read achievement defs" on public.achievement_defs;
create policy "read achievement defs" on public.achievement_defs for select using (true);

insert into public.achievement_defs (code, track, tier, threshold, bonus_xp)
select t.track || '_' || x.tier, t.track, x.tier, t.thresholds[x.tier + 1], (array[25, 100, 250, 500, 1000, 2000])[x.tier + 1]
from (values
  ('spots',     array[1, 20, 50, 100, 250, 500]),
  ('reviews',   array[1, 20, 50, 100, 250, 500]),
  ('photos',    array[1, 20, 50, 100, 250, 500]),
  ('videos',    array[1, 10, 25, 50, 100, 250]),
  ('followers', array[1, 10, 50, 100, 500, 1000]),
  ('likes',     array[1, 25, 100, 250, 1000, 2500])
) as t(track, thresholds)
cross join generate_series(0, 5) as x(tier)
on conflict (code) do update
  set track = excluded.track, tier = excluded.tier, threshold = excluded.threshold, bonus_xp = excluded.bonus_xp;

-- ---------- 2) earned achievements ----------
create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null references public.achievement_defs(code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);
create index if not exists user_achievements_user_idx on public.user_achievements (user_id, earned_at desc);

alter table public.user_achievements enable row level security;
drop policy if exists "read achievements" on public.user_achievements;
create policy "read achievements" on public.user_achievements for select using (true);
-- no insert / update / delete policy on purpose: only sync_progress() writes here
revoke insert, update, delete on public.user_achievements from anon, authenticated;
revoke insert, update, delete on public.achievement_defs from anon, authenticated;

-- ---------- 2b) showcase: up to 3 earned achievements shown on your profile ----------
alter table public.profiles add column if not exists showcase text[] not null default '{}';

create or replace function public.profiles_showcase_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int := coalesce(array_length(new.showcase, 1), 0);
begin
  if tg_op = 'UPDATE' and new.showcase is not distinct from old.showcase then
    return new;
  end if;
  if n > 3 then
    raise exception 'You can show at most 3 achievements.';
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

drop trigger if exists profiles_showcase_guard_trg on public.profiles;
create trigger profiles_showcase_guard_trg
  before insert or update on public.profiles
  for each row execute function public.profiles_showcase_guard();

-- ---------- 3) counting (internal) ----------
create or replace function public.progress_counts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'spots',     (select count(*) from public.spots   where created_by = p_user),
    'reviews',   (select count(*) from public.reviews where user_id = p_user),
    'photos',    (select count(*) from public.media   where user_id = p_user and type = 'image'),
    'videos',    (select count(*) from public.media   where user_id = p_user and type = 'video'),
    'followers', (select count(*) from public.follows where following_id = p_user),
    'likes',     (select count(*) from public.media_likes l
                    join public.media m on m.id = l.media_id
                   where m.user_id = p_user and l.user_id <> p_user)
  );
$$;
revoke all on function public.progress_counts(uuid) from public, anon, authenticated;

-- XP needed to reach a level: 25 * (level - 1) * level   (L2 = 50, L5 = 500, L10 = 2250, L20 = 9500)
create or replace function public.level_start_xp(p_level int)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$ select 25 * (greatest(p_level, 1) - 1) * greatest(p_level, 1) $$;

create or replace function public.level_for_xp(p_xp int)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$ select floor((1 + sqrt(1 + greatest(p_xp, 0) / 6.25)) / 2)::int $$;

-- ---------- 4) read progress of any user ----------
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

  total := base + bonus;
  lvl := public.level_for_xp(total);

  return jsonb_build_object(
    'xp', total,
    'level', lvl,
    'level_start_xp', public.level_start_xp(lvl),
    'next_level_xp', public.level_start_xp(lvl + 1),
    'counts', c,
    'achievements', ach,
    'showcase', to_jsonb(coalesce(show, '{}'::text[]))
  );
end;
$$;
revoke all on function public.get_progress(uuid) from public;
grant execute on function public.get_progress(uuid) to anon, authenticated;

-- ---------- 5) give out new achievements to the logged-in user ----------
create or replace function public.sync_progress()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  before_p jsonb;
  after_p jsonb;
  c jsonb;
  fresh text[];
begin
  if uid is null then
    return null;
  end if;

  before_p := public.get_progress(uid);
  c := before_p->'counts';

  with ins as (
    insert into public.user_achievements (user_id, code)
    select uid, d.code
      from public.achievement_defs d
     where (c->>d.track)::int >= d.threshold
    on conflict do nothing
    returning code
  )
  select coalesce(array_agg(code), '{}') into fresh from ins;

  after_p := public.get_progress(uid);

  return after_p || jsonb_build_object(
    'old_level', (before_p->>'level')::int,
    'new_achievements', to_jsonb(fresh)
  );
end;
$$;
revoke all on function public.sync_progress() from public, anon;
grant execute on function public.sync_progress() to authenticated;
$file14$;
  end if;
end $check$;

-- ---------- 16-subscription.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.subscriptions') is null then
    execute $file16$
-- =====================================================
-- DiveING Plus: subscription ($1.99 / month, 14 days free)
-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Needs all earlier SQL files (esp. photos-profile.sql and videos-feed.sql).
--
-- Who can do what
--   not logged in ..... look at the map and the feed
--   registered ........ + add spots, + write reviews, follow people   (as before)
--   Plus (trial/paid) . + post photos and videos
--   admins ............ everything, no subscription needed
--
-- When a subscription ends, the photos and videos of that user are deleted
-- after 30 days (a daily job in the app does this, see /api/cron/purge).
-- Spots and reviews are never deleted. Subscribing again within the 30 days
-- keeps everything.
-- =====================================================

-- ---------- 1) subscriptions (written ONLY by the Stripe webhook) ----------
create table if not exists public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'none',   -- none | trialing | active | past_due | canceled | unpaid | incomplete ...
  had_trial boolean not null default false, -- one free trial per person
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  ended_at timestamptz,                  -- when the access stopped (null while it works)
  last_event_at timestamptz not null default 'epoch',
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
-- no insert / update / delete policy on purpose
revoke insert, update, delete on public.subscriptions from anon, authenticated;

-- ---------- 2) does a status give access? ----------
-- past_due = the card failed, Stripe is still trying again: access stays for now
create or replace function public.status_has_access(p_status text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$ select p_status in ('trialing', 'active', 'past_due') $$;

-- may the logged-in user post photos / videos?  (admin, or trial / paid subscription)
create or replace function public.has_media_access()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin()
      or exists (
        select 1 from public.subscriptions s
         where s.user_id = (select auth.uid())
           and public.status_has_access(s.status)
      );
$$;
grant execute on function public.has_media_access() to authenticated;
revoke execute on function public.has_media_access() from anon, public;

-- ---------- 3) the rules for posting ----------
drop policy if exists "insert own media" on public.media;
create policy "insert own media" on public.media
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_verified()
    and public.has_media_access()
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
    and public.has_media_access()
  );

drop policy if exists "spot videos upload" on storage.objects;
create policy "spot videos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
    and public.has_media_access()
  );

-- ---------- 4) what the app shows (plan, trial end, purge date) ----------
create or replace function public.my_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  s public.subscriptions;
  adm boolean;
begin
  if uid is null then
    return jsonb_build_object('registered', false, 'admin', false, 'can_post_media', false, 'status', 'none');
  end if;
  adm := public.is_admin();
  select * into s from public.subscriptions where user_id = uid;
  return jsonb_build_object(
    'registered', true,
    'admin', adm,
    'status', coalesce(s.status, 'none'),
    'can_post_media', adm or (s.user_id is not null and public.status_has_access(s.status)),
    'had_trial', coalesce(s.had_trial, false),
    'trial_end', s.trial_end,
    'current_period_end', s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'ended_at', s.ended_at,
    'purge_at', case when s.ended_at is not null and not public.status_has_access(s.status)
                     then s.ended_at + interval '30 days' end
  );
end;
$$;
grant execute on function public.my_access() to authenticated;
revoke execute on function public.my_access() from anon, public;

-- ---------- 5) called by the Stripe webhook only (service role) ----------
create or replace function public.apply_subscription(
  p_user uuid,
  p_customer text,
  p_subscription text,
  p_status text,
  p_trial_end timestamptz,
  p_period_end timestamptz,
  p_cancel_at_end boolean,
  p_event_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.subscriptions as s
    (user_id, stripe_customer_id, stripe_subscription_id, status, had_trial, trial_end,
     current_period_end, cancel_at_period_end, ended_at, last_event_at, updated_at)
  values
    (p_user, p_customer, p_subscription, p_status, p_trial_end is not null, p_trial_end,
     p_period_end, coalesce(p_cancel_at_end, false),
     case when public.status_has_access(p_status) then null else now() end,
     p_event_at, now())
  on conflict (user_id) do update set
    stripe_customer_id     = coalesce(excluded.stripe_customer_id, s.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    status                 = excluded.status,
    had_trial              = s.had_trial or excluded.had_trial,
    trial_end              = coalesce(excluded.trial_end, s.trial_end),
    current_period_end     = excluded.current_period_end,
    cancel_at_period_end   = excluded.cancel_at_period_end,
    ended_at               = case when public.status_has_access(excluded.status) then null
                                  else coalesce(s.ended_at, now()) end,
    last_event_at          = excluded.last_event_at,
    updated_at             = now()
  where s.last_event_at <= excluded.last_event_at;   -- ignore events that arrive late
end;
$$;
revoke all on function public.apply_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  to service_role;

-- ---------- 6) who is due for the 30-day clean-up? (service role only) ----------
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
     and exists (select 1 from public.media m where m.user_id = s.user_id)
     and not exists (select 1 from public.admins a where a.user_id = s.user_id)
   order by s.ended_at
   limit greatest(p_limit, 1);
$$;
revoke all on function public.users_due_for_purge(int) from public, anon, authenticated;
grant execute on function public.users_due_for_purge(int) to service_role;
$file16$;
  end if;
end $check$;

-- ---------- 17-plus.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.media_upload_log') is null or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'media' and column_name = 'posted_with_plus') then
    execute $file17$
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
$file17$;
  end if;
end $check$;

-- ---------- 18-gear-and-fish.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.gear_items') is null or to_regclass('public.fish_sightings') is null then
    execute $file18$
-- DiveING: gear list on profiles + "fish seen here" at dive spots
-- Run once in the Supabase SQL editor. Safe to run again.

-- ---------- gear ----------
create table if not exists public.gear_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'other' check (category in ('suit','mask','fins','bcd','regulator','computer','light','camera','other')),
  url text check (url is null or (char_length(url) <= 600 and url ~* '^https?://')),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists gear_user_idx on public.gear_items (user_id, created_at desc);
alter table public.gear_items enable row level security;

drop policy if exists "gear is public" on public.gear_items;
create policy "gear is public" on public.gear_items for select using (true);
drop policy if exists "add own gear" on public.gear_items;
create policy "add own gear" on public.gear_items for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());
drop policy if exists "edit own gear" on public.gear_items;
create policy "edit own gear" on public.gear_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "delete own gear" on public.gear_items;
create policy "delete own gear" on public.gear_items for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.gear_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.gear_items g where g.user_id = new.user_id) >= 60 then
    raise exception 'Your gear list is full (60 items).';
  end if;
  return new;
end $$;
drop trigger if exists gear_limit_trg on public.gear_items;
create trigger gear_limit_trg before insert on public.gear_items for each row execute function public.gear_limit();

-- ---------- fish seen at a spot ----------
create table if not exists public.fish_sightings (
  spot_id uuid not null references public.spots(id) on delete cascade,
  species text not null check (char_length(species) between 2 and 60),   -- lower-case key
  species_name text not null check (char_length(species_name) between 2 and 60),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (spot_id, species, user_id)
);
create index if not exists fish_spot_idx on public.fish_sightings (spot_id);
alter table public.fish_sightings enable row level security;

drop policy if exists "fish is public" on public.fish_sightings;
create policy "fish is public" on public.fish_sightings for select using (true);
drop policy if exists "add own sighting" on public.fish_sightings;
create policy "add own sighting" on public.fish_sightings for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());
drop policy if exists "remove own sighting" on public.fish_sightings;
create policy "remove own sighting" on public.fish_sightings for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create or replace function public.fish_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.species := lower(btrim(new.species));
  new.species_name := btrim(new.species_name);
  if (select count(*) from public.fish_sightings f where f.spot_id = new.spot_id and f.user_id = new.user_id) >= 40 then
    raise exception 'That is a lot of fish for one spot (40 per person).';
  end if;
  return new;
end $$;
drop trigger if exists fish_limit_trg on public.fish_sightings;
create trigger fish_limit_trg before insert on public.fish_sightings for each row execute function public.fish_limit();

-- species list of a spot with counts and "did I see it" (one call)
create or replace function public.spot_fish(p_spot uuid)
returns table (species text, species_name text, seen_by bigint, i_saw boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select f.species, (array_agg(f.species_name order by f.created_at))[1], count(*)::bigint,
         coalesce(bool_or(f.user_id = (select auth.uid())), false)
  from public.fish_sightings f where f.spot_id = p_spot
  group by f.species order by count(*) desc, f.species limit 100
$$;
grant execute on function public.spot_fish(uuid) to anon, authenticated;
$file18$;
  end if;
end $check$;

-- ---------- 19-schools-pro.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.school_offers') is null or to_regclass('public.school_photos') is null then
    execute $file19$
-- DiveING: dive school pages (info, courses, prices, drop-ins, photos, favourite spots, team)
-- Run once in the Supabase SQL editor (after roles.sql). Safe to run again.

-- ---------- more info on a school ----------
alter table public.schools
  add column if not exists address text check (address is null or char_length(address) <= 200),
  add column if not exists hours text check (hours is null or char_length(hours) <= 300),
  add column if not exists languages text check (languages is null or char_length(languages) <= 120);

-- ---------- roles inside a school: admin (manages everything) or member (adds photos) ----------
alter table public.school_members add column if not exists role text not null default 'admin';
alter table public.school_members drop constraint if exists school_members_role_check;
alter table public.school_members add constraint school_members_role_check check (role in ('admin', 'member'));
-- everyone who was staff before keeps full rights (the default 'admin' did that)

create or replace function public.is_school_admin(target_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.school_members
    where school_id = target_school and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.can_post_school(target_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_verified() and (public.is_admin() or public.is_school_member(target_school));
$$;
grant execute on function public.is_school_admin(uuid), public.can_post_school(uuid) to authenticated;

-- only school admins (not plain members) may change the school page
drop policy if exists "staff or admin update schools" on public.schools;
create policy "staff or admin update schools" on public.schools
  for update to authenticated
  using (public.is_school_admin(id)) with check (public.is_school_admin(id));

-- ---------- courses and drop-in dates, with prices ----------
create table if not exists public.school_offers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  kind text not null default 'course' check (kind in ('course', 'dropin')),
  title text not null check (char_length(title) between 1 and 100),
  description text check (description is null or char_length(description) <= 1000),
  price numeric(9,2) check (price is null or (price >= 0 and price <= 100000)),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  duration text check (duration is null or char_length(duration) <= 60),
  schedule text check (schedule is null or char_length(schedule) <= 200),   -- e.g. "Every Saturday 9:00"
  dates date[] not null default '{}',                                        -- next start dates
  created_at timestamptz not null default now()
);
create index if not exists school_offers_idx on public.school_offers (school_id, kind, created_at);
alter table public.school_offers enable row level security;
drop policy if exists "offers are public" on public.school_offers;
create policy "offers are public" on public.school_offers for select using (true);
drop policy if exists "school admins write offers" on public.school_offers;
create policy "school admins write offers" on public.school_offers for all to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

-- ---------- typical / favourite dive spots of a school ----------
create table if not exists public.school_spots (
  school_id uuid not null references public.schools(id) on delete cascade,
  spot_id uuid not null references public.spots(id) on delete cascade,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (school_id, spot_id)
);
alter table public.school_spots enable row level security;
drop policy if exists "school spots are public" on public.school_spots;
create policy "school spots are public" on public.school_spots for select using (true);
drop policy if exists "school admins write spots" on public.school_spots;
create policy "school admins write spots" on public.school_spots for all to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

-- ---------- school photos (optionally tied to one of its favourite spots) ----------
create table if not exists public.school_photos (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  spot_id uuid references public.spots(id) on delete set null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null check (char_length(path) <= 200),
  caption text check (caption is null or char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists school_photos_idx on public.school_photos (school_id, created_at desc);
alter table public.school_photos enable row level security;
drop policy if exists "school photos are public" on public.school_photos;
create policy "school photos are public" on public.school_photos for select using (true);
drop policy if exists "members add school photos" on public.school_photos;
create policy "members add school photos" on public.school_photos for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_post_school(school_id) and path like school_id::text || '/%');
drop policy if exists "delete school photos" on public.school_photos;
create policy "delete school photos" on public.school_photos for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_school_admin(school_id));

create or replace function public.school_photos_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.school_photos p where p.school_id = new.school_id) >= 300 then
    raise exception 'This school has reached 300 photos.';
  end if;
  return new;
end $$;
drop trigger if exists school_photos_limit_trg on public.school_photos;
create trigger school_photos_limit_trg before insert on public.school_photos for each row execute function public.school_photos_limit();

-- storage bucket: files are stored as <school-id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-photos', 'school-photos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760;

drop policy if exists "school photos read" on storage.objects;
create policy "school photos read" on storage.objects for select using (bucket_id = 'school-photos');
drop policy if exists "school photos upload" on storage.objects;
create policy "school photos upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'school-photos'
    and case when (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
             then public.can_post_school(((storage.foldername(name))[1])::uuid) else false end
  );
drop policy if exists "school photos delete" on storage.objects;
create policy "school photos delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'school-photos'
    and case when (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
             then public.is_school_admin(((storage.foldername(name))[1])::uuid)
                  or public.can_post_school(((storage.foldername(name))[1])::uuid) else false end
  );

-- ---------- team ----------
create or replace function public.school_my_role(p_school uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when public.is_admin() then 'admin'
              else (select m.role from public.school_members m where m.school_id = p_school and m.user_id = (select auth.uid())) end;
$$;

create or replace function public.school_team(p_school uuid)
returns table (user_id uuid, username text, avatar_url text, role text)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id, p.username, p.avatar_url, m.role
  from public.school_members m join public.profiles p on p.id = m.user_id
  where m.school_id = p_school order by (m.role = 'admin') desc, p.username;
$$;

create or replace function public.school_add_member(p_school uuid, p_username text, p_role text default 'member')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  if not public.is_school_admin(p_school) then raise exception 'Only school admins can add people.'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role.'; end if;
  select id into uid from public.profiles where lower(username) = lower(btrim(p_username));
  if uid is null then raise exception 'No user with that name.'; end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, uid, p_role)
  on conflict (school_id, user_id) do update set role = excluded.role;
end $$;

create or replace function public.school_remove_member(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_school_admin(p_school) or p_user = (select auth.uid())) then
    raise exception 'Only school admins can remove people.';
  end if;
  delete from public.school_members where school_id = p_school and user_id = p_user;
end $$;

grant execute on function public.school_my_role(uuid), public.school_team(uuid), public.school_add_member(uuid, text, text),
  public.school_remove_member(uuid, uuid) to authenticated;
grant execute on function public.school_team(uuid) to anon;
$file19$;
  end if;
end $check$;

-- ---------- 20-chat-and-finder.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.messages') is null or to_regclass('public.user_blocks') is null then
    execute $file20$
-- DiveING: chat between people + diver finder
-- Run once in the Supabase SQL editor (after social.sql). Safe to run again.

-- ---------- finder fields on profiles (people choose to be found: default OFF) ----------
alter table public.profiles
  add column if not exists birth_year smallint check (birth_year is null or birth_year between 1900 and 2100),
  add column if not exists in_finder boolean not null default false,
  add column if not exists allow_dms boolean not null default true,
  add column if not exists looking_for text check (looking_for is null or char_length(looking_for) <= 120);

-- ---------- blocking ----------
create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
drop policy if exists "see own blocks" on public.user_blocks;
create policy "see own blocks" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
drop policy if exists "block someone" on public.user_blocks;
create policy "block someone" on public.user_blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
drop policy if exists "unblock someone" on public.user_blocks;
create policy "unblock someone" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create or replace function public.can_message(p_to uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_to <> (select auth.uid())
     and coalesce((select allow_dms from public.profiles where id = p_to), false)
     and not exists (select 1 from public.user_blocks b
                      where (b.blocker_id = p_to and b.blocked_id = (select auth.uid()))
                         or (b.blocker_id = (select auth.uid()) and b.blocked_id = p_to));
$$;
grant execute on function public.can_message(uuid) to authenticated;

-- ---------- messages ----------
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at desc);
create index if not exists messages_inbox_idx on public.messages (recipient_id, read_at, created_at desc);
alter table public.messages enable row level security;

drop policy if exists "read my messages" on public.messages;
create policy "read my messages" on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
drop policy if exists "send a message" on public.messages;
create policy "send a message" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_verified() and public.can_message(recipient_id));
-- no update / delete policies: messages can not be changed (read marks go through chat_mark_read)

create or replace function public.messages_rate_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.body := btrim(new.body);
  if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Slow down a little, you are sending too fast.';
  end if;
  return new;
end $$;
drop trigger if exists messages_rate_limit_trg on public.messages;
create trigger messages_rate_limit_trg before insert on public.messages for each row execute function public.messages_rate_limit();

create or replace function public.chat_mark_read(p_other uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.messages set read_at = now()
   where recipient_id = (select auth.uid()) and sender_id = p_other and read_at is null;
$$;

create or replace function public.chat_unread_count()
returns int language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int from public.messages where recipient_id = (select auth.uid()) and read_at is null;
$$;

create or replace function public.chat_threads()
returns table (other_id uuid, username text, avatar_url text, last_body text, last_at timestamptz, last_from_me boolean, unread bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  with me as (select (select auth.uid()) as id),
  last_msg as (
    select distinct on (case when m.sender_id = me.id then m.recipient_id else m.sender_id end)
           case when m.sender_id = me.id then m.recipient_id else m.sender_id end as other_id,
           m.body, m.created_at, (m.sender_id = me.id) as from_me
    from public.messages m, me
    where m.sender_id = me.id or m.recipient_id = me.id
    order by case when m.sender_id = me.id then m.recipient_id else m.sender_id end, m.created_at desc
  )
  select l.other_id, p.username, p.avatar_url, l.body, l.created_at, l.from_me,
         (select count(*) from public.messages x, me where x.sender_id = l.other_id and x.recipient_id = me.id and x.read_at is null)
  from last_msg l join public.profiles p on p.id = l.other_id
  order by l.created_at desc limit 100;
$$;

create or replace function public.block_user(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.user_blocks (blocker_id, blocked_id) values ((select auth.uid()), p_user) on conflict do nothing;
$$;
create or replace function public.unblock_user(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.user_blocks where blocker_id = (select auth.uid()) and blocked_id = p_user;
$$;
create or replace function public.is_blocked_by_me(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_blocks where blocker_id = (select auth.uid()) and blocked_id = p_user);
$$;

-- ---------- diver finder ----------
create or replace function public.find_divers(
  p_min_dives int default null, p_max_dives int default null,
  p_area text default null, p_min_age int default null, p_max_age int default null,
  p_level text default null, p_activity text default null,
  p_sort text default 'recommended', p_limit int default 30, p_offset int default 0)
returns table (id uuid, username text, display_name text, avatar_url text, bio text, location text,
               cert_level text, dive_count int, age int, activities text[], looking_for text, allow_dms boolean, score int)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  me uuid := (select auth.uid());
  my_acts text[];
  my_loc text;
begin
  if me is null or not public.is_verified() then return; end if;
  select pr.activities, lower(btrim(pr.location)) into my_acts, my_loc from public.profiles pr where pr.id = me;
  return query
  select * from (
    select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.location,
           case when p.show_cert then p.cert_level end as cert_level,
           case when p.show_cert then p.dive_count end as dive_count,
           case when p.birth_year is not null then extract(year from now())::int - p.birth_year end as age,
           p.activities, p.looking_for, p.allow_dms,
           ( coalesce(cardinality(array(select unnest(p.activities) intersect select unnest(coalesce(my_acts, '{}')))), 0) * 2
             + case when my_loc is not null and lower(btrim(p.location)) = my_loc then 5 else 0 end )::int as score
    from public.profiles p
    where p.in_finder and p.id <> me
      and not exists (select 1 from public.user_blocks b where (b.blocker_id = p.id and b.blocked_id = me) or (b.blocker_id = me and b.blocked_id = p.id))
      and (p_area is null or btrim(p_area) = '' or p.location ilike '%' || btrim(p_area) || '%')
      and (p_activity is null or p_activity = '' or p_activity = any(p.activities))
      and (p_level is null or p_level = '' or (p.show_cert and p.cert_level = p_level))
      and (p_min_dives is null or (p.show_cert and p.dive_count >= p_min_dives))
      and (p_max_dives is null or (p.show_cert and p.dive_count <= p_max_dives))
      and (p_min_age is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year >= p_min_age))
      and (p_max_age is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year <= p_max_age))
  ) t
  order by case when p_sort = 'recommended' then t.score end desc nulls last,
           case when p_sort = 'dives' then t.dive_count end desc nulls last,
           t.username
  limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
end $$;

grant execute on function public.chat_mark_read(uuid), public.chat_unread_count(), public.chat_threads(),
  public.block_user(uuid), public.unblock_user(uuid), public.is_blocked_by_me(uuid),
  public.find_divers(int, int, text, int, int, text, text, text, int, int) to authenticated;
$file20$;
  end if;
end $check$;

-- ---------- 21-media-private.sql (only when it is missing) ----------
do $check$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'media' and column_name = 'is_private') then
    execute $file21$
-- DiveING: private / public posts
-- Run once in the Supabase SQL editor (after 17-plus.sql). Safe to run again.
-- A private post is visible only to you (and admins): not on the spot, not in the feed, not on your profile for others.

alter table public.media add column if not exists is_private boolean not null default false;

drop policy if exists "read media" on public.media;
create policy "read media" on public.media for select
  using (not is_private or user_id = (select auth.uid()) or public.is_admin());

-- the owner may only change the caption and the private switch (nothing else)
create or replace function public.media_update_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then
    new.user_id := old.user_id;
    new.spot_id := old.spot_id;
    new.type := old.type;
    new.storage_path := old.storage_path;
    new.poster_path := old.poster_path;
    new.duration_s := old.duration_s;
    new.created_at := old.created_at;
    new.posted_with_plus := old.posted_with_plus;
  end if;
  return new;
end $$;
drop trigger if exists media_update_guard_trg on public.media;
create trigger media_update_guard_trg before update on public.media for each row execute function public.media_update_guard();

-- the feed never shows private posts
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
    where not m.is_private
      and m.id <> all (coalesce(p_exclude, '{}'))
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
$file21$;
  end if;
end $check$;

-- ---------- 22-school-pages.sql (only when it is missing) ----------
do $check$
begin
  if to_regclass('public.school_follows') is null or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'schools' and column_name = 'tagline') then
    execute $file22$
-- DiveING: school website pages (branding, course categories, followers, "trained at")
-- Run once in the Supabase SQL editor (after 19-schools-pro.sql). Safe to run again.

-- ---------- look and content of the school page ----------
alter table public.schools
  add column if not exists tagline text check (tagline is null or char_length(tagline) <= 200),
  add column if not exists badges text[] not null default '{}' check (cardinality(badges) <= 6),
  add column if not exists services text[] not null default '{}' check (cardinality(services) <= 14),
  add column if not exists founded_year smallint check (founded_year is null or founded_year between 1900 and 2100),
  add column if not exists accent text not null default 'teal' check (accent in ('teal', 'ocean', 'coral', 'violet', 'forest', 'sun')),
  add column if not exists logo_path text check (logo_path is null or char_length(logo_path) <= 200),
  add column if not exists cover_path text check (cover_path is null or char_length(cover_path) <= 200);

-- ---------- course category + level, title of team members ----------
alter table public.school_offers
  add column if not exists category text not null default 'other' check (category in ('scuba', 'tec', 'freediving', 'snorkel', 'other')),
  add column if not exists level_label text check (level_label is null or char_length(level_label) <= 30);

alter table public.school_members
  add column if not exists title text check (title is null or char_length(title) <= 40);

drop function if exists public.school_team(uuid);
create or replace function public.school_team(p_school uuid)
returns table (user_id uuid, username text, avatar_url text, role text, title text)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id, p.username, p.avatar_url, m.role, m.title
  from public.school_members m join public.profiles p on p.id = m.user_id
  where m.school_id = p_school order by (m.role = 'admin') desc, p.username;
$$;
grant execute on function public.school_team(uuid) to anon, authenticated;

create or replace function public.school_set_title(p_school uuid, p_user uuid, p_title text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_school_admin(p_school) then raise exception 'Only school admins can do that.'; end if;
  update public.school_members set title = nullif(btrim(p_title), '') where school_id = p_school and user_id = p_user;
end $$;
grant execute on function public.school_set_title(uuid, uuid, text) to authenticated;

-- ---------- follow a school / "I trained here" ----------
create table if not exists public.school_follows (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create table if not exists public.school_alumni (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create index if not exists school_alumni_user_idx on public.school_alumni (user_id);
alter table public.school_follows enable row level security;
alter table public.school_alumni enable row level security;

drop policy if exists "follows are public" on public.school_follows;
create policy "follows are public" on public.school_follows for select using (true);
drop policy if exists "follow a school" on public.school_follows;
create policy "follow a school" on public.school_follows for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());
drop policy if exists "unfollow a school" on public.school_follows;
create policy "unfollow a school" on public.school_follows for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "alumni are public" on public.school_alumni;
create policy "alumni are public" on public.school_alumni for select using (true);
drop policy if exists "add myself as alumni" on public.school_alumni;
create policy "add myself as alumni" on public.school_alumni for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());
drop policy if exists "remove myself as alumni" on public.school_alumni;
create policy "remove myself as alumni" on public.school_alumni for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.school_stats(p_school uuid)
returns table (followers bigint, alumni bigint, i_follow boolean, i_trained boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select (select count(*) from public.school_follows f where f.school_id = p_school),
         (select count(*) from public.school_alumni a where a.school_id = p_school),
         exists (select 1 from public.school_follows f where f.school_id = p_school and f.user_id = (select auth.uid())),
         exists (select 1 from public.school_alumni a where a.school_id = p_school and a.user_id = (select auth.uid()));
$$;
grant execute on function public.school_stats(uuid) to anon, authenticated;
$file22$;
  end if;
end $check$;

-- ---------- 23-school-theme.sql (only when it is missing) ----------
do $check$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'schools' and column_name = 'theme') then
    execute $file23$
-- DiveING: school page designer (colours, fonts, background picture). Run once in the Supabase SQL editor after 22.
alter table public.schools
  add column if not exists theme jsonb not null default '{}'::jsonb check (pg_column_size(theme) <= 4000),
  add column if not exists bg_path text check (bg_path is null or char_length(bg_path) <= 200);
$file23$;
  end if;
end $check$;

-- ---------- 24-school-owner-and-visibility.sql (only when it is missing) ----------
do $check$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'schools' and column_name = 'show') or coalesce(pg_get_function_result(to_regprocedure('public.school_team(uuid)')) not like '%is_owner%', true) then
    execute $file24$
-- DiveING: school owner transfer + choose which parts of the school page are shown.
-- Run once in the Supabase SQL editor after 22 and 23. Safe to run again.

alter table public.schools
  add column if not exists show jsonb not null default '{}'::jsonb check (pg_column_size(show) <= 2000);

-- team list now says who the owner is
drop function if exists public.school_team(uuid);
create or replace function public.school_team(p_school uuid)
returns table (user_id uuid, username text, avatar_url text, role text, title text, is_owner boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id, p.username, p.avatar_url, m.role, m.title, (s.owner_id = m.user_id)
  from public.school_members m
  join public.profiles p on p.id = m.user_id
  join public.schools s on s.id = m.school_id
  where m.school_id = p_school
  order by (s.owner_id = m.user_id) desc, (m.role = 'admin') desc, p.username;
$$;
grant execute on function public.school_team(uuid) to anon, authenticated;

-- only the current owner (or a site admin) hands the school over; the new owner becomes a school admin
create or replace function public.school_set_owner(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare cur uuid;
begin
  select owner_id into cur from public.schools where id = p_school;
  if not (public.is_admin() or cur = (select auth.uid()) or (cur is null and public.is_school_admin(p_school))) then
    raise exception 'Only the owner can hand over the school.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Unknown user.'; end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, p_user, 'admin')
    on conflict (school_id, user_id) do update set role = 'admin';
  update public.schools set owner_id = p_user where id = p_school;
end $$;
grant execute on function public.school_set_owner(uuid, uuid) to authenticated;

-- the owner cannot be removed or demoted by other admins
create or replace function public.school_remove_member(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_school_admin(p_school) or p_user = (select auth.uid())) then
    raise exception 'Only school admins can remove people.';
  end if;
  if exists (select 1 from public.schools where id = p_school and owner_id = p_user) then
    raise exception 'The owner cannot be removed. Hand the school over to someone else first.';
  end if;
  delete from public.school_members where school_id = p_school and user_id = p_user;
end $$;

create or replace function public.school_add_member(p_school uuid, p_username text, p_role text default 'member')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  if not public.is_school_admin(p_school) then raise exception 'Only school admins can add people.'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role.'; end if;
  select id into uid from public.profiles where lower(username) = lower(btrim(p_username));
  if uid is null then raise exception 'No user with that name.'; end if;
  if p_role = 'member' and exists (select 1 from public.schools where id = p_school and owner_id = uid) then
    raise exception 'The owner is always an admin.';
  end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, uid, p_role)
  on conflict (school_id, user_id) do update set role = excluded.role;
end $$;
grant execute on function public.school_add_member(uuid, text, text), public.school_remove_member(uuid, uuid) to authenticated;
$file24$;
  end if;
end $check$;

-- ---------- 25-approval-guests-review-likes.sql ----------
-- =====================================================
-- DiveING: approval by an admin, posts without an account, likes on reviews
-- Paste into Supabase > SQL Editor > New query > Run
-- (needs all earlier files up to 24; safe to run more than once)
--
--   reviews, spots, photos and videos get a "status":
--     pending   only the author and admins see it, it waits in the admin menu
--     approved  everyone sees it
--   Everything that exists now stays visible (approved). Posts by admins are approved at once.
--   Guests post through the server (app/api/guest). The database itself stays closed for them.
-- =====================================================

-- ---------- 1) setting: whose posts wait? ----------
-- 'all'    everybody except admins (default)
-- 'guests' only people without an account
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values ('approval', 'all') on conflict (key) do nothing;

create or replace function public.approval_mode()
returns text
language sql stable security definer set search_path = public, pg_temp
as $$ select coalesce((select value from public.app_settings where key = 'approval'), 'all') $$;
revoke all on function public.approval_mode() from public;
grant execute on function public.approval_mode() to anon, authenticated, service_role;

create or replace function public.admin_set_approval(p_mode text)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_mode is null or p_mode not in ('all', 'guests') then raise exception 'Unknown setting.'; end if;
  insert into public.app_settings (key, value) values ('approval', p_mode)
  on conflict (key) do update set value = excluded.value;
end $$;
revoke all on function public.admin_set_approval(text) from public, anon;
grant execute on function public.admin_set_approval(text) to authenticated;

-- does a post of the logged-in user have to wait?
create or replace function public.needs_approval()
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select public.approval_mode() = 'all' and not public.is_admin() $$;
revoke all on function public.needs_approval() from public;
grant execute on function public.needs_approval() to anon, authenticated, service_role;

-- ---------- 2) new columns ----------
alter table public.reviews
  add column if not exists status text not null default 'approved',
  add column if not exists guest_name text;
alter table public.media
  add column if not exists status text not null default 'approved',
  add column if not exists guest_name text;
alter table public.spots
  add column if not exists status text not null default 'approved',
  add column if not exists guest_name text;

-- the level of a spot is optional (new spots without one were refused in some databases)
alter table public.spots alter column level drop not null;
alter table public.spots alter column level drop default;

alter table public.reviews alter column user_id drop not null;
alter table public.media alter column user_id drop not null;

alter table public.reviews drop constraint if exists reviews_status_check;
alter table public.reviews add constraint reviews_status_check check (status in ('pending', 'approved'));
alter table public.media drop constraint if exists media_status_check;
alter table public.media add constraint media_status_check check (status in ('pending', 'approved'));
alter table public.spots drop constraint if exists spots_status_check;
alter table public.spots add constraint spots_status_check check (status in ('pending', 'approved'));

alter table public.reviews drop constraint if exists reviews_author_check;
alter table public.reviews add constraint reviews_author_check
  check (user_id is not null or (guest_name is not null and char_length(guest_name) between 1 and 30));
alter table public.media drop constraint if exists media_author_check;
alter table public.media add constraint media_author_check
  check (user_id is not null or (guest_name is not null and char_length(guest_name) between 1 and 30));
alter table public.spots drop constraint if exists spots_guest_name_check;
alter table public.spots add constraint spots_guest_name_check
  check (guest_name is null or char_length(guest_name) between 1 and 30);

create index if not exists reviews_pending_idx on public.reviews (created_at) where status = 'pending';
create index if not exists media_pending_idx on public.media (created_at) where status = 'pending';
create index if not exists spots_pending_idx on public.spots (created_at) where status = 'pending';

-- ---------- 3) who sees what ----------
drop policy if exists "read reviews" on public.reviews;
create policy "read reviews" on public.reviews for select
  using (status = 'approved' or user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "read spots" on public.spots;
create policy "read spots" on public.spots for select
  using (status = 'approved' or created_by = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "read media" on public.media;
create policy "read media" on public.media for select
  using ((status = 'approved' and not is_private) or user_id = (select auth.uid()) or (select public.is_admin()));

-- the averages only count approved reviews (also for the author)
create or replace view public.spot_ratings with (security_invoker = true) as
  select spot_id, round(avg(rating), 1) as avg_rating, count(*) as review_count
  from public.reviews
  where spot_id is not null and status = 'approved'
  group by spot_id;

create or replace view public.school_ratings with (security_invoker = true) as
  select school_id, round(avg(rating), 1) as avg_rating, count(*) as review_count
  from public.reviews
  where school_id is not null and status = 'approved'
  group by school_id;

-- the files of posts that wait must not be found by listing the folder
-- (the pictures themselves are still shown through their public address)
drop policy if exists "spot photos read" on storage.objects;
create policy "spot photos read" on storage.objects for select
  using (bucket_id = 'spot-photos'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
drop policy if exists "spot videos read" on storage.objects;
create policy "spot videos read" on storage.objects for select
  using (bucket_id = 'spot-videos'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

-- ---------- 4) the status is set by the database, never by the browser ----------
-- "no logged-in user" (auth.uid() is null) = SQL editor or our own server. Guests cannot get here:
-- there is no rule that lets them write into these tables.

create or replace function public.reviews_guard()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or current_setting('dv.connect', true) = '1' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.guest_name := null;
    new.status := case when public.needs_approval() then 'pending' else 'approved' end;
    return new;
  end if;
  new.user_id := old.user_id;
  new.spot_id := old.spot_id;
  new.school_id := old.school_id;
  new.created_at := old.created_at;
  new.guest_name := old.guest_name;
  if not public.is_admin() then
    new.status := old.status;
    -- a changed review has to be checked again
    if public.needs_approval() and (new.rating <> old.rating or new.body is distinct from old.body) then
      new.status := 'pending';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists reviews_guard_trg on public.reviews;
create trigger reviews_guard_trg before insert or update on public.reviews
  for each row execute function public.reviews_guard();

create or replace function public.spots_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or current_setting('dv.connect', true) = '1' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := uid;
    new.updated_by := uid;
    new.updated_at := now();
    new.guest_name := null;
    new.status := case when public.needs_approval() then 'pending' else 'approved' end;
    if not public.is_admin() then
      new.is_verified := false;   -- only admins can mark a spot as checked
      new.osm_id := null;
    end if;
  else
    new.updated_by := uid;
    new.updated_at := now();
    new.created_by := old.created_by;
    new.guest_name := old.guest_name;
    if not public.is_admin() then
      new.is_verified := old.is_verified;
      new.osm_id := old.osm_id;
      new.status := old.status;
    end if;
  end if;
  return new;
end $$;

create or replace function public.media_before_insert()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null then
    new.guest_name := null;
    new.status := case when public.needs_approval() then 'pending' else 'approved' end;
  end if;
  if new.user_id is null then
    new.posted_with_plus := false;
    return new;   -- guests have no monthly limit here, the server limits them
  end if;
  -- real subscribers only: admins are never purged
  new.posted_with_plus := exists (select 1 from public.subscriptions s
                                   where s.user_id = new.user_id and public.status_has_access(s.status))
                          and not exists (select 1 from public.admins a where a.user_id = new.user_id);
  insert into public.media_upload_log (user_id) values (new.user_id);
  return new;
end $$;

create or replace function public.media_update_guard()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.user_id := old.user_id;
    new.guest_name := old.guest_name;
    new.spot_id := old.spot_id;
    new.type := old.type;
    new.storage_path := old.storage_path;
    new.poster_path := old.poster_path;
    new.duration_s := old.duration_s;
    new.created_at := old.created_at;
    new.posted_with_plus := old.posted_with_plus;
    new.status := old.status;
    if public.needs_approval() and new.caption is distinct from old.caption then
      new.status := 'pending';
    end if;
  end if;
  return new;
end $$;

-- ---------- 5) numbers and lists only count what is public ----------
create or replace function public.progress_counts(p_user uuid)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'spots',     (select count(*) from public.spots   where created_by = p_user and status = 'approved'),
    'reviews',   (select count(*) from public.reviews where user_id = p_user and status = 'approved'),
    'photos',    (select count(*) from public.media   where user_id = p_user and type = 'image' and status = 'approved'),
    'videos',    (select count(*) from public.media   where user_id = p_user and type = 'video' and status = 'approved'),
    'followers', (select count(*) from public.follows where following_id = p_user),
    'likes',     (select count(*) from public.media_likes l
                    join public.media m on m.id = l.media_id
                   where m.user_id = p_user and l.user_id <> p_user)
  );
$$;
revoke all on function public.progress_counts(uuid) from public, anon, authenticated;

create or replace function public.get_profile(p_username text)
returns table (
  id uuid, username text, display_name text, avatar_url text, bio text, location text,
  cert_level text, cert_agency text, dive_count int, activities text[], created_at timestamptz,
  show_follow_lists boolean,
  post_count bigint, follower_count bigint, following_count bigint,
  is_following boolean, follows_me boolean
)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare me uuid := auth.uid();
begin
  return query
  select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.location,
         case when p.show_cert or p.id = me then p.cert_level end,
         case when p.show_cert or p.id = me then p.cert_agency end,
         case when p.show_cert or p.id = me then p.dive_count end,
         p.activities, p.created_at, p.show_follow_lists,
         (select count(*) from public.media m
           where m.user_id = p.id and (p.id = me or (m.status = 'approved' and not m.is_private))),
         (select count(*) from public.follows f where f.following_id = p.id),
         (select count(*) from public.follows f where f.follower_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = p.id and f.following_id = me)
  from public.profiles p
  where lower(p.username) = lower(p_username)
  limit 1;
end $$;

-- the feed: only approved posts, and posts of guests show the guest name (user_id is empty then)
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
      coalesce(pr.username, m.guest_name) as username, pr.cert_level,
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
    left join public.profiles pr on pr.id = m.user_id
    join public.spots s on s.id = m.spot_id
    where not m.is_private
      and m.status = 'approved'
      and s.status = 'approved'
      and m.id <> all (coalesce(p_exclude, '{}'))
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

-- ---------- 6) likes on reviews ----------
create table if not exists public.review_likes (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  review_id uuid not null references public.reviews(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, review_id)
);
create index if not exists review_likes_review_idx on public.review_likes (review_id);
alter table public.review_likes enable row level security;

-- same rule as for photos: the number is public, WHO liked is not
drop policy if exists "read own review likes" on public.review_likes;
create policy "read own review likes" on public.review_likes
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "like reviews as self" on public.review_likes;
create policy "like reviews as self" on public.review_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified()
              and exists (select 1 from public.reviews r where r.id = review_id and r.status = 'approved'));
drop policy if exists "unlike reviews as self" on public.review_likes;
create policy "unlike reviews as self" on public.review_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.review_like_counts(p_spot uuid default null, p_school uuid default null)
returns table (review_id uuid, like_count bigint)
language sql stable security definer set search_path = ''
as $$
  select l.review_id, count(*)
  from public.review_likes l
  join public.reviews r on r.id = l.review_id
  where (p_spot is not null and r.spot_id = p_spot) or (p_school is not null and r.school_id = p_school)
  group by l.review_id;
$$;
revoke all on function public.review_like_counts(uuid, uuid) from public;
grant execute on function public.review_like_counts(uuid, uuid) to anon, authenticated;

-- ---------- 7) posts of guests ----------
-- Every guest gets a code (DV-XXXX-XXXX). Whoever has the code can ask to connect the post to an
-- account, and an admin decides. The codes are not readable through the website.
create table if not exists public.guest_posts (
  id bigint generated always as identity primary key,
  code text not null,
  kind text not null check (kind in ('review', 'spot', 'media')),
  target_id uuid not null,
  guest_name text not null,
  ip_hash text,                 -- only against spam, deleted after two days
  requested_by uuid references public.profiles(id) on delete set null,
  connected_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kind, target_id)
);
create index if not exists guest_posts_code_idx on public.guest_posts (code);
create index if not exists guest_posts_ip_idx on public.guest_posts (ip_hash, created_at desc);
alter table public.guest_posts enable row level security;
revoke all on public.guest_posts from anon, authenticated;
grant all on public.guest_posts to service_role;

-- pictures of guests wait in a closed bucket until an admin approves them
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest-uploads', 'guest-uploads', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins read guest uploads" on storage.objects;
create policy "admins read guest uploads" on storage.objects for select to authenticated
  using (bucket_id = 'guest-uploads' and (select public.is_admin()));
drop policy if exists "admins delete guest uploads" on storage.objects;
create policy "admins delete guest uploads" on storage.objects for delete to authenticated
  using (bucket_id = 'guest-uploads' and (select public.is_admin()));
-- when an admin approves a guest picture, it is copied into the public bucket
drop policy if exists "admins publish photos" on storage.objects;
create policy "admins publish photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-photos' and (select public.is_admin()));

-- ---------- 8) decisions of the admins ----------
create table if not exists public.moderation_log (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('review', 'spot', 'media')),
  target_id uuid not null,
  title text,
  user_id uuid references public.profiles(id) on delete cascade,
  guest_name text,
  approved boolean not null,
  note text check (note is null or char_length(note) <= 300),
  data jsonb,                   -- the text of a declined review or spot, in case it was a mistake
  decided_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists moderation_log_user_idx on public.moderation_log (user_id, created_at desc);
alter table public.moderation_log enable row level security;
revoke all on public.moderation_log from anon, authenticated;

create or replace function public.admin_pending_count()
returns int
language sql stable security definer set search_path = public, pg_temp
as $$
  select case when not public.is_admin() then 0 else (
      (select count(*) from public.reviews where status = 'pending')
    + (select count(*) from public.spots where status = 'pending')
    + (select count(*) from public.media where status = 'pending' and not is_private)
    + (select count(*) from public.guest_posts where requested_by is not null and connected_to is null)
  )::int end;
$$;
revoke all on function public.admin_pending_count() from public, anon;
grant execute on function public.admin_pending_count() to authenticated;

-- everything that waits, oldest first
create or replace function public.admin_queue(p_limit int default 100)
returns table (
  kind text, id uuid, created_at timestamptz,
  user_id uuid, username text, guest_name text,
  place_kind text, place_id uuid, place_name text, activity text,
  data jsonb
)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
  select * from (
    select 'review'::text, r.id, r.created_at, r.user_id, p.username, r.guest_name,
           case when r.spot_id is not null then 'spot' else 'school' end, coalesce(r.spot_id, r.school_id),
           coalesce(s.name, sc.name), coalesce(s.activity, sc.activity),
           jsonb_build_object('rating', r.rating, 'body', r.body)
      from public.reviews r
      left join public.profiles p on p.id = r.user_id
      left join public.spots s on s.id = r.spot_id
      left join public.schools sc on sc.id = r.school_id
     where r.status = 'pending'
    union all
    select 'spot', s.id, s.created_at, s.created_by, p.username, s.guest_name,
           'spot', s.id, s.name, s.activity,
           jsonb_build_object('description', s.description, 'level', s.level, 'max_depth_m', s.max_depth_m,
                              'best_season', s.best_season, 'country_code', s.country_code, 'lat', s.lat, 'lng', s.lng)
      from public.spots s
      left join public.profiles p on p.id = s.created_by
     where s.status = 'pending'
    union all
    select 'media', m.id, m.created_at, m.user_id, p.username, m.guest_name,
           'spot', s.id, s.name, s.activity,
           jsonb_build_object('type', m.type, 'storage_path', m.storage_path, 'poster_path', m.poster_path,
                              'duration_s', m.duration_s, 'caption', m.caption)
      from public.media m
      join public.spots s on s.id = m.spot_id
      left join public.profiles p on p.id = m.user_id
     where m.status = 'pending' and not m.is_private
  ) q (k, i, c, u, un, g, pk, pi, pn, a, d)
  order by q.c
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end $$;
revoke all on function public.admin_queue(int) from public, anon;
grant execute on function public.admin_queue(int) to authenticated;

-- approve or decline one post. Declined posts are deleted; the answer lists the files that belong to them.
create or replace function public.admin_moderate(p_kind text, p_id uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  v_user uuid; v_guest text; v_title text; v_data jsonb; v_files jsonb := '[]';
  v_note text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;

  if p_kind = 'review' then
    select r.user_id, r.guest_name, coalesce(s.name, sc.name), jsonb_build_object('rating', r.rating, 'body', r.body, 'spot_id', r.spot_id, 'school_id', r.school_id)
      into v_user, v_guest, v_title, v_data
      from public.reviews r left join public.spots s on s.id = r.spot_id left join public.schools sc on sc.id = r.school_id
     where r.id = p_id and r.status = 'pending' for update of r;
  elsif p_kind = 'spot' then
    select s.created_by, s.guest_name, s.name, to_jsonb(s) - 'location'
      into v_user, v_guest, v_title, v_data
      from public.spots s where s.id = p_id and s.status = 'pending' for update;
  elsif p_kind = 'media' then
    select m.user_id, m.guest_name, s.name, jsonb_build_object('type', m.type, 'caption', m.caption)
      into v_user, v_guest, v_title, v_data
      from public.media m join public.spots s on s.id = m.spot_id
     where m.id = p_id and m.status = 'pending' for update of m;
  else
    raise exception 'Unknown kind.';
  end if;
  if v_title is null then raise exception 'This post was already handled.' using errcode = 'P0002'; end if;

  if p_approve then
    if p_kind = 'review' then update public.reviews set status = 'approved' where id = p_id;
    elsif p_kind = 'spot' then update public.spots set status = 'approved', is_verified = true where id = p_id;
    else update public.media set status = 'approved' where id = p_id;
    end if;
  else
    if p_kind = 'review' then
      delete from public.reviews where id = p_id;
    else
      select coalesce(jsonb_agg(jsonb_build_object('type', m.type, 'storage_path', m.storage_path, 'poster_path', m.poster_path)), '[]')
        into v_files from public.media m
       where (p_kind = 'media' and m.id = p_id) or (p_kind = 'spot' and m.spot_id = p_id);
      if p_kind = 'spot' then delete from public.spots where id = p_id;
      else delete from public.media where id = p_id;
      end if;
    end if;
  end if;

  insert into public.moderation_log (kind, target_id, title, user_id, guest_name, approved, note, data, decided_by)
  values (p_kind, p_id, v_title, v_user, v_guest, p_approve, case when p_approve then null else v_note end,
          case when p_approve then null else v_data end, me);
  return jsonb_build_object('files', v_files);
end $$;
revoke all on function public.admin_moderate(text, uuid, boolean, text) from public, anon;
grant execute on function public.admin_moderate(text, uuid, boolean, text) to authenticated;

-- what I sent: things that wait, and what was declined in the last 30 days
create or replace function public.my_submissions()
returns table (kind text, id uuid, title text, status text, note text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp
as $$
  select * from (
    select 'review'::text, r.id, coalesce(s.name, sc.name), 'pending'::text, null::text, r.created_at
      from public.reviews r left join public.spots s on s.id = r.spot_id left join public.schools sc on sc.id = r.school_id
     where r.user_id = auth.uid() and r.status = 'pending'
    union all
    select 'spot', s.id, s.name, 'pending', null, s.created_at
      from public.spots s where s.created_by = auth.uid() and s.status = 'pending'
    union all
    select 'media', m.id, s.name, 'pending', null, m.created_at
      from public.media m join public.spots s on s.id = m.spot_id
     where m.user_id = auth.uid() and m.status = 'pending' and not m.is_private
    union all
    select l.kind, l.target_id, l.title, 'declined', l.note, l.created_at
      from public.moderation_log l
     where l.user_id = auth.uid() and not l.approved and l.created_at > now() - interval '30 days'
  ) q (k, i, t, st, n, c)
  order by q.c desc
  limit 100;
$$;
revoke all on function public.my_submissions() from public, anon;
grant execute on function public.my_submissions() to authenticated;

-- ---------- 9) connect a guest post to an account ----------
-- the person with the code asks ...
create or replace function public.request_guest_connect(p_code text)
returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if auth.uid() is null or not public.is_verified() then
    raise exception 'Please log in and confirm your email first.' using errcode = '42501';
  end if;
  update public.guest_posts g set requested_by = auth.uid()
   where g.code = upper(trim(p_code)) and g.connected_to is null
     and (g.requested_by is null or g.requested_by = auth.uid());
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.request_guest_connect(text) from public, anon;
grant execute on function public.request_guest_connect(text) to authenticated;

-- ... and an admin sees the list and decides
create or replace function public.admin_guest_posts(p_query text default '', p_limit int default 100)
returns table (
  kind text, id uuid, code text, guest_name text, title text, preview text, status text,
  created_at timestamptz, requested_by text, storage_path text
)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare q text := lower(trim(coalesce(p_query, '')));
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
  select g.kind, g.target_id, g.code, g.guest_name,
         coalesce(s.name, rs.name, rsc.name, ms.name),
         left(coalesce(r.body, s.description, m.caption, ''), 160),
         coalesce(r.status, s.status, m.status),
         g.created_at, p.username, m.storage_path
    from public.guest_posts g
    left join public.reviews r on g.kind = 'review' and r.id = g.target_id
    left join public.spots s on g.kind = 'spot' and s.id = g.target_id
    left join public.media m on g.kind = 'media' and m.id = g.target_id
    left join public.spots rs on rs.id = r.spot_id
    left join public.schools rsc on rsc.id = r.school_id
    left join public.spots ms on ms.id = m.spot_id
    left join public.profiles p on p.id = g.requested_by
   where g.connected_to is null
     and coalesce(r.id, s.id, m.id) is not null
     and (q = '' or strpos(lower(g.code), q) > 0 or strpos(lower(g.guest_name), q) > 0
          or strpos(lower(coalesce(s.name, rs.name, rsc.name, ms.name, '')), q) > 0)
   order by (g.requested_by is null), g.created_at desc
   limit least(greatest(coalesce(p_limit, 100), 1), 300);
end $$;
revoke all on function public.admin_guest_posts(text, int) from public, anon;
grant execute on function public.admin_guest_posts(text, int) to authenticated;

create or replace function public.admin_dismiss_connect(p_kind text, p_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.guest_posts set requested_by = null where kind = p_kind and target_id = p_id;
end $$;
revoke all on function public.admin_dismiss_connect(text, uuid) from public, anon;
grant execute on function public.admin_dismiss_connect(text, uuid) to authenticated;

-- p_path: new place of a picture (the browser of the admin copies it into the folder of the account first)
create or replace function public.admin_connect_guest(p_kind text, p_id uuid, p_username text, p_path text default null)
returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; n int;
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  select p.id into v_user from public.profiles p where lower(p.username) = lower(trim(p_username));
  if v_user is null then raise exception 'There is no account with this username.'; end if;

  perform set_config('dv.connect', '1', true);   -- lets the author change, only inside this function call
  if p_kind = 'review' then
    begin
      update public.reviews set user_id = v_user, guest_name = null where id = p_id and user_id is null;
      get diagnostics n = row_count;
    exception when unique_violation then
      raise exception 'This account already has its own review here. Delete one of the two first.';
    end;
  elsif p_kind = 'spot' then
    update public.spots set created_by = v_user, guest_name = null where id = p_id and created_by is null and guest_name is not null;
    get diagnostics n = row_count;
  elsif p_kind = 'media' then
    if p_path is not null and p_path not like v_user::text || '/%' then raise exception 'Wrong path.'; end if;
    update public.media set user_id = v_user, guest_name = null, storage_path = coalesce(p_path, storage_path)
     where id = p_id and user_id is null;
    get diagnostics n = row_count;
  else
    raise exception 'Unknown kind.';
  end if;
  perform set_config('dv.connect', '', true);
  if n = 0 then raise exception 'This post is no longer a guest post.'; end if;

  update public.guest_posts set connected_to = v_user where kind = p_kind and target_id = p_id;
  return v_user;
end $$;
revoke all on function public.admin_connect_guest(text, uuid, text, text) from public, anon;
grant execute on function public.admin_connect_guest(text, uuid, text, text) to authenticated;

-- tell the API about the new tables and functions right away
notify pgrst, 'reload schema';

-- ---------- 26-more-activities.sql ----------
-- =====================================================
-- DiveING: 24 activities instead of 6 (tennis, volleyball, swimming, snorkelling, rowing, golf ...)
-- Paste into Supabase > SQL Editor > New query > Run
-- (needs 12-activities.sql; safe to run more than once)
--
-- The names pickleball, discgolf and fitness are allowed here but not offered on the website.
-- To add another one later: add it to the list in known_activity() here AND in lib/activities.ts.
-- =====================================================

create or replace function public.known_activity(p text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p = any (array[
    'diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling',
    'swimming', 'snorkeling', 'rowing', 'surfing', 'sailing', 'fishing',
    'running', 'skiing', 'riding',
    'tennis', 'pickleball', 'volleyball', 'basketball', 'soccer', 'baseball', 'tabletennis',
    'golf', 'discgolf', 'skateboarding', 'iceskating', 'fitness'
  ]);
$$;
create or replace function public.known_activities(p text[])
returns boolean
language sql immutable set search_path = ''
as $$ select cardinality(p) <= 40 and not exists (select 1 from unnest(p) a where not coalesce(public.known_activity(a), false)) $$;
grant execute on function public.known_activity(text) to anon, authenticated, service_role;
grant execute on function public.known_activities(text[]) to anon, authenticated, service_role;

alter table public.spots drop constraint if exists spots_activity_check;
alter table public.spots add constraint spots_activity_check check (public.known_activity(activity));

alter table public.schools drop constraint if exists schools_activity_check;
alter table public.schools add constraint schools_activity_check check (public.known_activity(activity));

alter table public.profiles drop constraint if exists profiles_activities_check;
alter table public.profiles add constraint profiles_activities_check check (public.known_activities(activities));

-- sign-up: knows the new activities too. It also no longer fails when the 18+ answer is missing
-- (that happened when a user was added by hand in the Supabase dashboard).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := trim(coalesce(new.raw_user_meta_data->>'username', ''));
  final_name text;
  lvl text := new.raw_user_meta_data->>'cert_level';
  agency text := new.raw_user_meta_data->>'cert_agency';
  acts text[] := '{}';
begin
  if wanted !~ '^[A-Za-z0-9_-]{3,30}$' then
    wanted := 'diver_' || substr(new.id::text, 1, 8);
  end if;
  final_name := wanted;
  if exists (select 1 from public.profiles where lower(username) = lower(final_name)) then
    final_name := left(wanted, 25) || '_' || substr(new.id::text, 1, 4);
  end if;

  if lvl is null or lvl not in
     ('not_certified', 'open_water', 'advanced_open_water', 'rescue', 'divemaster', 'instructor') then
    lvl := null;
  end if;
  if agency is null or agency not in ('PADI', 'SSI', 'NAUI', 'CMAS', 'BSAC', 'SDI', 'Other') then
    agency := null;
  end if;

  -- activities: keep only known values, no duplicates
  if jsonb_typeof(new.raw_user_meta_data->'activities') = 'array' then
    select coalesce(array_agg(distinct a), '{}')
      into acts
      from jsonb_array_elements_text(new.raw_user_meta_data->'activities') as t(a)
      where public.known_activity(a);
  end if;

  insert into public.profiles (id, username, cert_level, cert_agency, activities)
  values (new.id, final_name, lvl, agency, acts);

  insert into public.profile_private (user_id, adult_confirmed)
  values (new.id, coalesce((new.raw_user_meta_data->>'adult_confirmed') = 'true', false));

  return new;
end;
$$;

notify pgrst, 'reload schema';

commit;

-- the answer you should see: everything = true
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'media' and column_name = 'is_private') as private_posts,
       to_regclass('public.review_likes') is not null as review_likes,
       to_regclass('public.guest_posts') is not null as guest_posts,
       public.known_activity('rowing') as sports;
