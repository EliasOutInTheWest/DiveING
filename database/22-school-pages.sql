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
