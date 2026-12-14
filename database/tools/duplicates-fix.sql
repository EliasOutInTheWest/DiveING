-- =====================================================
-- STEP 2: merge the duplicates found by duplicates-check.sql
-- Run duplicates-check.sql first and look at the list. This script uses exactly the same rules.
--
-- For every group of the same place it keeps ONE entry (the one with more photos, reviews, likes and routes,
-- then the longer description, then the older one) and moves everything from the others to it:
--   spots:   photos/videos, reviews, likes, boat routes, logbook entries
--   schools: reviews, boat routes, staff members
-- Empty fields of the kept entry (description, website, depth ...) are filled from the removed one.
-- Then the extra entries are deleted. It runs as one block: if anything fails, nothing is changed.
-- Safe to run more than once.
-- =====================================================
do $$
declare
  r record;
  l record;
  done uuid[] := '{}';
  merged_spots int := 0;
  merged_schools int := 0;
begin
  -- ---------- spots ----------
  for r in
    select s.id, s.name, s.activity, s.location,
           lower(regexp_replace(replace(replace(trim(s.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) as n
    from public.spots s
    order by (select count(*) from public.media m where m.spot_id = s.id)
           + (select count(*) from public.reviews x where x.spot_id = s.id)
           + (select count(*) from public.spot_likes lk where lk.spot_id = s.id)
           + (select count(*) from public.boat_routes b where b.spot_id = s.id) desc,
             length(coalesce(s.description, '')) desc, s.created_at asc, s.id
  loop
    if r.id = any(done) then continue; end if;
    for l in
      select o.id
      from public.spots o
      where o.id <> r.id and not (o.id = any(done)) and o.activity = r.activity
        and ( (lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) = r.n
               and st_dwithin(o.location, r.location, 1000))
           or (st_dwithin(o.location, r.location, 400)
               and (lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) like r.n || '%'
                    or r.n like lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) || '%')) )
    loop
      -- fill empty fields of the kept spot
      update public.spots k set
        description  = coalesce(nullif(k.description, ''), o.description),
        max_depth_m  = coalesce(k.max_depth_m, o.max_depth_m),
        best_season  = coalesce(k.best_season, o.best_season),
        country_code = coalesce(k.country_code, o.country_code),
        is_verified  = k.is_verified or o.is_verified,
        created_by   = coalesce(k.created_by, o.created_by)
      from public.spots o
      where k.id = r.id and o.id = l.id;

      update public.media set spot_id = r.id where spot_id = l.id;
      insert into public.reviews (user_id, spot_id, rating, body, created_at)
        select user_id, r.id, rating, body, created_at from public.reviews where spot_id = l.id
        on conflict do nothing;
      insert into public.spot_likes (user_id, spot_id, created_at)
        select user_id, r.id, created_at from public.spot_likes where spot_id = l.id
        on conflict do nothing;
      update public.boat_routes br set spot_id = r.id
        where br.spot_id = l.id
          and not exists (select 1 from public.boat_routes x where x.school_id = br.school_id and x.spot_id = r.id);
      if to_regclass('public.logbook_entries') is not null then
        update public.logbook_entries set spot_id = r.id where spot_id = l.id;
      end if;

      delete from public.spots where id = l.id;   -- leftovers (duplicate likes etc.) go with it
      done := done || l.id;
      merged_spots := merged_spots + 1;
    end loop;
  end loop;

  -- ---------- schools / shops / providers ----------
  for r in
    select c.id, c.name, c.activity, c.location,
           lower(regexp_replace(replace(replace(trim(c.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) as n
    from public.schools c
    order by (select count(*) from public.reviews x where x.school_id = c.id)
           + (select count(*) from public.boat_routes b where b.school_id = c.id)
           + (select count(*) from public.school_members m where m.school_id = c.id) desc,
             length(coalesce(c.description, '')) desc, c.created_at asc, c.id
  loop
    if r.id = any(done) then continue; end if;
    for l in
      select o.id
      from public.schools o
      where o.id <> r.id and not (o.id = any(done)) and o.activity = r.activity
        and ( (lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) = r.n
               and st_dwithin(o.location, r.location, 1000))
           or (st_dwithin(o.location, r.location, 400)
               and (lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) like r.n || '%'
                    or r.n like lower(regexp_replace(replace(replace(trim(o.name), 'Centre', 'Center'), 'centre', 'center'), '\s+', ' ', 'g')) || '%')) )
    loop
      update public.schools k set
        description = coalesce(nullif(k.description, ''), o.description),
        website     = coalesce(nullif(k.website, ''), o.website),
        phone       = coalesce(nullif(k.phone, ''), o.phone),
        email       = coalesce(nullif(k.email, ''), o.email),
        country_code = coalesce(k.country_code, o.country_code),
        owner_id    = coalesce(k.owner_id, o.owner_id)
      from public.schools o
      where k.id = r.id and o.id = l.id;

      insert into public.reviews (user_id, school_id, rating, body, created_at)
        select user_id, r.id, rating, body, created_at from public.reviews where school_id = l.id
        on conflict do nothing;
      update public.boat_routes br set school_id = r.id
        where br.school_id = l.id
          and not exists (select 1 from public.boat_routes x where x.school_id = r.id and x.spot_id = br.spot_id);
      insert into public.school_members (school_id, user_id, created_at)
        select r.id, user_id, created_at from public.school_members where school_id = l.id
        on conflict do nothing;

      delete from public.schools where id = l.id;
      done := done || l.id;
      merged_schools := merged_schools + 1;
    end loop;
  end loop;

  raise notice 'Merged % duplicate spots and % duplicate schools.', merged_spots, merged_schools;
end
$$;

-- check: this list should now be empty (run duplicates-check.sql again)
select count(*) as spots_after, (select count(*) from public.schools) as schools_after from public.spots;
