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
