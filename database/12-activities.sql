-- =====================================================
-- Adventure map: more than diving
--   - every spot and every school/provider gets an "activity"
--     (diving, hiking, camping, biking, climbing, paddling)
--   - every user can choose favourite activities (profiles.activities);
--     the map and the feed then show only those. Empty = show everything.
--   - sign-up stores the chosen activities
--   - get_feed() can filter by activity
-- Paste into Supabase > SQL Editor > New query > Run
-- Needs all earlier SQL files (including videos-feed.sql). Safe to run more than once.
-- =====================================================

-- ---------- 1) activity of spots and schools ----------
-- all existing rows become 'diving'
alter table public.spots   add column if not exists activity text not null default 'diving';
alter table public.schools add column if not exists activity text not null default 'diving';

alter table public.spots drop constraint if exists spots_activity_check;
alter table public.spots add constraint spots_activity_check
  check (activity in ('diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling'));

alter table public.schools drop constraint if exists schools_activity_check;
alter table public.schools add constraint schools_activity_check
  check (activity in ('diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling'));

create index if not exists spots_activity_idx on public.spots (activity);
create index if not exists schools_activity_idx on public.schools (activity);

-- ---------- 2) favourite activities of a user ----------
-- empty list = no choice made = show everything
alter table public.profiles add column if not exists activities text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_activities_check;
alter table public.profiles add constraint profiles_activities_check
  check (
    cardinality(activities) <= 6
    and activities <@ array['diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling']::text[]
  );

-- ---------- 3) sign-up: also store the chosen activities ----------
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
      where a in ('diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling');
  end if;

  insert into public.profiles (id, username, cert_level, cert_agency, activities)
  values (new.id, final_name, lvl, agency, acts);

  insert into public.profile_private (user_id, adult_confirmed)
  values (new.id, (new.raw_user_meta_data->>'adult_confirmed') = 'true');

  return new;
end;
$$;

-- the old feed function has fewer parameters: remove it, so there is only one
drop function if exists public.get_feed(text, int, uuid[]);

-- ---------- 4) the feed (replaces the old version) ----------
-- p_mode    'foryou' (recommended) or 'newest'
-- p_limit   how many posts (1 to 30)
-- p_exclude posts the app already shows (used instead of page numbers)
-- p_activities only posts of spots with these activities (null or empty = all)
--
-- Score for "For you" = popularity x freshness x interest, then small adjustments:
--   popularity   1 + 2 * ln(1 + likes)
--   freshness    0.15 + 0.85 * e^(-age in days / 10)      (new posts first, old ones never vanish)
--   interest     +60% if you liked the spot, +25% if it is in a country of a spot you liked
--   level        (diving spots only) beginners and uncertified divers see beginner spots first (x1.3),
--                advanced divers see harder spots a bit more (x1.2)
--   already seen x0.25, your own posts x0.5, videos x1.15
--   daily jitter between x0.9 and x1.1 so the feed is not identical every time
-- Posts with 3 or more different reports are hidden.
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
