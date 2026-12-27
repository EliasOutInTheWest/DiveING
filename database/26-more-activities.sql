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
