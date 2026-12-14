-- =====================================================
-- Videos + reels-style feed
--   - videos for "media" (new bucket "spot-videos", poster image, duration)
--   - media_views: which posts you have already seen (private)
--   - get_feed(): the recommendation ("For you" / "Newest")
-- Paste into Supabase > SQL Editor > New query > Run
-- Needs photos-profile.sql and likes-filters.sql first. Safe to run more than once.
-- =====================================================

-- ---------- 1) new columns on media ----------
alter table public.media
  add column if not exists poster_path text,
  add column if not exists duration_s int;

alter table public.media drop constraint if exists media_duration_check;
alter table public.media add constraint media_duration_check
  check (duration_s is null or (duration_s >= 1 and duration_s <= 300));

-- ---------- 2) video storage ----------
-- 50 MB is the upload limit of the free Supabase plan.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-videos', 'spot-videos', true, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "spot videos read" on storage.objects;
create policy "spot videos read" on storage.objects
  for select using (bucket_id = 'spot-videos');

drop policy if exists "spot videos upload" on storage.objects;
create policy "spot videos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
  );

drop policy if exists "spot videos delete" on storage.objects;
create policy "spot videos delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'spot-videos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

-- ---------- 3) insert rule for media (now also checks the poster path) ----------
drop policy if exists "insert own media" on public.media;
create policy "insert own media" on public.media
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_verified()
    and storage_path like (select auth.uid())::text || '/%'
    and (poster_path is null or poster_path like (select auth.uid())::text || '/%')
  );

-- ---------- 4) which posts did I already see? (private, only your own rows) ----------
create table if not exists public.media_views (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, media_id)
);
create index if not exists media_views_media_idx on public.media_views (media_id);
alter table public.media_views enable row level security;

drop policy if exists "read own views" on public.media_views;
create policy "read own views" on public.media_views
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "insert own views" on public.media_views;
create policy "insert own views" on public.media_views
  for insert to authenticated with check (user_id = (select auth.uid()));

-- indexes that make the feed faster
create index if not exists media_likes_media_idx on public.media_likes (media_id);
create index if not exists media_reports_media_idx on public.media_reports (media_id);

-- ---------- 5) the feed ----------
-- p_mode    'foryou' (recommended) or 'newest'
-- p_limit   how many posts (1 to 30)
-- p_exclude posts the app already shows (used instead of page numbers)
--
-- Score for "For you" = popularity x freshness x interest, then small adjustments:
--   popularity   1 + 2 * ln(1 + likes)
--   freshness    0.15 + 0.85 * e^(-age in days / 10)      (new posts first, old ones never vanish)
--   interest     +60% if you liked the spot, +25% if it is in a country of a spot you liked
--   level        beginners and uncertified divers see beginner spots first (x1.3),
--                advanced divers see harder spots a bit more (x1.2)
--   already seen x0.25, your own posts x0.5, videos x1.15
--   daily jitter between x0.9 and x1.1 so the feed is not identical every time
-- Posts with 3 or more different reports are hidden.
create or replace function public.get_feed(
  p_mode text default 'foryou',
  p_limit int default 12,
  p_exclude uuid[] default '{}'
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
      s.name as spot_name, s.country_code as spot_country, s.level as spot_level,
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
        select 1 from public.media_views v, mine
        where v.media_id = m.id and v.user_id = mine.uid
      ) as seen
    from public.media m
    join public.profiles pr on pr.id = m.user_id
    join public.spots s on s.id = m.spot_id
    where m.id <> all (coalesce(p_exclude, '{}'))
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
            when c.spot_level = 'beginner'
                 and (mine.lvl is null or mine.lvl in ('not_certified', 'open_water')) then 1.3
            when c.spot_level in ('intermediate', 'advanced')
                 and mine.lvl in ('advanced_open_water', 'rescue', 'divemaster', 'instructor') then 1.2
            else 1
          end
        * case when c.seen then 0.25 else 1 end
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
    sc.username, sc.cert_level, sc.spot_name, sc.spot_country,
    sc.like_count, sc.liked
  from scored sc
  order by
    case when p_mode = 'newest' then extract(epoch from sc.created_at)::float8 else sc.score end desc,
    sc.id
  limit least(greatest(coalesce(p_limit, 12), 1), 30);
$$;

revoke all on function public.get_feed(text, int, uuid[]) from public;
grant execute on function public.get_feed(text, int, uuid[]) to anon, authenticated;
