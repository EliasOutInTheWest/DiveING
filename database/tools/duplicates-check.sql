-- =====================================================
-- STEP 1 (only looks, changes nothing): which spots / schools exist twice?
-- Paste into Supabase > SQL Editor > New query > Run.
-- Two entries count as the same place when they have the same activity and
--   - the same name (ignoring upper/lower case and extra spaces) within 1 km, or
--   - one name starts with the other (e.g. "Ten Mile Point" / "Ten Mile Point (White Rock Rd)") within 400 m.
-- "keep" is the entry that has more photos, reviews, likes and routes (then the longer description, then the older one).
-- =====================================================
with ranked as (
  select 'spot' as kind, s.id, s.name, s.activity, s.location, s.created_at, s.osm_id,
         lower(regexp_replace(replace(replace(trim(s.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) as n,
         (select count(*) from public.media m where m.spot_id = s.id)
         + (select count(*) from public.reviews r where r.spot_id = s.id)
         + (select count(*) from public.spot_likes l where l.spot_id = s.id)
         + (select count(*) from public.boat_routes b where b.spot_id = s.id) as refs,
         length(coalesce(s.description, '')) as dlen
  from public.spots s
  union all
  select 'school', c.id, c.name, c.activity, c.location, c.created_at, c.osm_id,
         lower(regexp_replace(replace(replace(trim(c.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')),
         (select count(*) from public.reviews r where r.school_id = c.id)
         + (select count(*) from public.boat_routes b where b.school_id = c.id)
         + (select count(*) from public.school_members m where m.school_id = c.id),
         length(coalesce(c.description, ''))
  from public.schools c
)
select a.kind,
       a.name as keep_name, a.id as keep_id, a.osm_id as keep_source, a.refs as keep_refs,
       b.name as remove_name, b.id as remove_id, b.osm_id as remove_source, b.refs as remove_refs,
       round(st_distance(a.location, b.location)::numeric) as meters_apart
from ranked a
join ranked b
  on a.kind = b.kind and a.id <> b.id and a.activity = b.activity
 and (a.refs, a.dlen, b.created_at, b.id) > (b.refs, b.dlen, a.created_at, a.id)   -- a is the better one
 and ( (a.n = b.n and st_dwithin(a.location, b.location, 1000))
    or (st_dwithin(a.location, b.location, 400) and (a.n like b.n || '%' or b.n like a.n || '%')) )
order by a.kind, a.name;
