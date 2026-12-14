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
