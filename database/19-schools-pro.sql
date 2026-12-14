-- DiveING: dive school pages (info, courses, prices, drop-ins, photos, favourite spots, team)
-- Run once in the Supabase SQL editor (after roles.sql). Safe to run again.

-- ---------- more info on a school ----------
alter table public.schools
  add column if not exists address text check (address is null or char_length(address) <= 200),
  add column if not exists hours text check (hours is null or char_length(hours) <= 300),
  add column if not exists languages text check (languages is null or char_length(languages) <= 120);

-- ---------- roles inside a school: admin (manages everything) or member (adds photos) ----------
alter table public.school_members add column if not exists role text not null default 'admin';
alter table public.school_members drop constraint if exists school_members_role_check;
alter table public.school_members add constraint school_members_role_check check (role in ('admin', 'member'));
-- everyone who was staff before keeps full rights (the default 'admin' did that)

create or replace function public.is_school_admin(target_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.school_members
    where school_id = target_school and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.can_post_school(target_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_verified() and (public.is_admin() or public.is_school_member(target_school));
$$;
grant execute on function public.is_school_admin(uuid), public.can_post_school(uuid) to authenticated;

-- only school admins (not plain members) may change the school page
drop policy if exists "staff or admin update schools" on public.schools;
create policy "staff or admin update schools" on public.schools
  for update to authenticated
  using (public.is_school_admin(id)) with check (public.is_school_admin(id));

-- ---------- courses and drop-in dates, with prices ----------
create table if not exists public.school_offers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  kind text not null default 'course' check (kind in ('course', 'dropin')),
  title text not null check (char_length(title) between 1 and 100),
  description text check (description is null or char_length(description) <= 1000),
  price numeric(9,2) check (price is null or (price >= 0 and price <= 100000)),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  duration text check (duration is null or char_length(duration) <= 60),
  schedule text check (schedule is null or char_length(schedule) <= 200),   -- e.g. "Every Saturday 9:00"
  dates date[] not null default '{}',                                        -- next start dates
  created_at timestamptz not null default now()
);
create index if not exists school_offers_idx on public.school_offers (school_id, kind, created_at);
alter table public.school_offers enable row level security;
drop policy if exists "offers are public" on public.school_offers;
create policy "offers are public" on public.school_offers for select using (true);
drop policy if exists "school admins write offers" on public.school_offers;
create policy "school admins write offers" on public.school_offers for all to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

-- ---------- typical / favourite dive spots of a school ----------
create table if not exists public.school_spots (
  school_id uuid not null references public.schools(id) on delete cascade,
  spot_id uuid not null references public.spots(id) on delete cascade,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (school_id, spot_id)
);
alter table public.school_spots enable row level security;
drop policy if exists "school spots are public" on public.school_spots;
create policy "school spots are public" on public.school_spots for select using (true);
drop policy if exists "school admins write spots" on public.school_spots;
create policy "school admins write spots" on public.school_spots for all to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

-- ---------- school photos (optionally tied to one of its favourite spots) ----------
create table if not exists public.school_photos (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  spot_id uuid references public.spots(id) on delete set null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null check (char_length(path) <= 200),
  caption text check (caption is null or char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists school_photos_idx on public.school_photos (school_id, created_at desc);
alter table public.school_photos enable row level security;
drop policy if exists "school photos are public" on public.school_photos;
create policy "school photos are public" on public.school_photos for select using (true);
drop policy if exists "members add school photos" on public.school_photos;
create policy "members add school photos" on public.school_photos for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_post_school(school_id) and path like school_id::text || '/%');
drop policy if exists "delete school photos" on public.school_photos;
create policy "delete school photos" on public.school_photos for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_school_admin(school_id));

create or replace function public.school_photos_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.school_photos p where p.school_id = new.school_id) >= 300 then
    raise exception 'This school has reached 300 photos.';
  end if;
  return new;
end $$;
drop trigger if exists school_photos_limit_trg on public.school_photos;
create trigger school_photos_limit_trg before insert on public.school_photos for each row execute function public.school_photos_limit();

-- storage bucket: files are stored as <school-id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-photos', 'school-photos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760;

drop policy if exists "school photos read" on storage.objects;
create policy "school photos read" on storage.objects for select using (bucket_id = 'school-photos');
drop policy if exists "school photos upload" on storage.objects;
create policy "school photos upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'school-photos'
    and case when (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
             then public.can_post_school(((storage.foldername(name))[1])::uuid) else false end
  );
drop policy if exists "school photos delete" on storage.objects;
create policy "school photos delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'school-photos'
    and case when (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
             then public.is_school_admin(((storage.foldername(name))[1])::uuid)
                  or public.can_post_school(((storage.foldername(name))[1])::uuid) else false end
  );

-- ---------- team ----------
create or replace function public.school_my_role(p_school uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when public.is_admin() then 'admin'
              else (select m.role from public.school_members m where m.school_id = p_school and m.user_id = (select auth.uid())) end;
$$;

create or replace function public.school_team(p_school uuid)
returns table (user_id uuid, username text, avatar_url text, role text)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id, p.username, p.avatar_url, m.role
  from public.school_members m join public.profiles p on p.id = m.user_id
  where m.school_id = p_school order by (m.role = 'admin') desc, p.username;
$$;

create or replace function public.school_add_member(p_school uuid, p_username text, p_role text default 'member')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  if not public.is_school_admin(p_school) then raise exception 'Only school admins can add people.'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role.'; end if;
  select id into uid from public.profiles where lower(username) = lower(btrim(p_username));
  if uid is null then raise exception 'No user with that name.'; end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, uid, p_role)
  on conflict (school_id, user_id) do update set role = excluded.role;
end $$;

create or replace function public.school_remove_member(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_school_admin(p_school) or p_user = (select auth.uid())) then
    raise exception 'Only school admins can remove people.';
  end if;
  delete from public.school_members where school_id = p_school and user_id = p_user;
end $$;

grant execute on function public.school_my_role(uuid), public.school_team(uuid), public.school_add_member(uuid, text, text),
  public.school_remove_member(uuid, uuid) to authenticated;
grant execute on function public.school_team(uuid) to anon;
