-- =====================================================
-- Likes (dive spots + photos), country, filters
-- Paste into Supabase > SQL Editor > New query > Run
-- (needs the earlier SQL files; safe to run more than once)
-- =====================================================

-- ---------- likes for dive spots ----------
create table if not exists public.spot_likes (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  spot_id uuid not null references public.spots(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
create index if not exists spot_likes_spot_idx on public.spot_likes (spot_id);
alter table public.spot_likes enable row level security;

-- nobody can see WHO liked what: you only read your own likes
drop policy if exists "read own spot likes" on public.spot_likes;
create policy "read own spot likes" on public.spot_likes
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "like spots as self" on public.spot_likes;
create policy "like spots as self" on public.spot_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());

drop policy if exists "unlike spots as self" on public.spot_likes;
create policy "unlike spots as self" on public.spot_likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- likes for photos ----------
create table if not exists public.media_likes (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, media_id)
);
create index if not exists media_likes_media_idx on public.media_likes (media_id);
alter table public.media_likes enable row level security;

drop policy if exists "read own photo likes" on public.media_likes;
create policy "read own photo likes" on public.media_likes
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "like photos as self" on public.media_likes;
create policy "like photos as self" on public.media_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_verified());

drop policy if exists "unlike photos as self" on public.media_likes;
create policy "unlike photos as self" on public.media_likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- public like numbers (counts only, no names) ----------
create or replace function public.spot_like_counts()
returns table (spot_id uuid, like_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select l.spot_id, count(*)
  from public.spot_likes l
  group by l.spot_id;
$$;

create or replace function public.media_like_counts(p_spot uuid)
returns table (media_id uuid, like_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select l.media_id, count(*)
  from public.media_likes l
  join public.media m on m.id = l.media_id
  where m.spot_id = p_spot
  group by l.media_id;
$$;

-- ---------- country (for the country filter) ----------
alter table public.spots add column if not exists country_code text;
alter table public.schools add column if not exists country_code text;

alter table public.spots drop constraint if exists spots_country_code_check;
alter table public.spots add constraint spots_country_code_check
  check (country_code is null or country_code ~ '^[A-Z]{2}$');

alter table public.schools drop constraint if exists schools_country_code_check;
alter table public.schools add constraint schools_country_code_check
  check (country_code is null or country_code ~ '^[A-Z]{2}$');

-- Your imported data is from Vancouver Island, so set Canada ("CA").
-- Change this if you imported another region (two-letter country code, capital letters).
update public.spots set country_code = 'CA' where country_code is null;
update public.schools set country_code = 'CA' where country_code is null;
