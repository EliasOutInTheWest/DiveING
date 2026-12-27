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
