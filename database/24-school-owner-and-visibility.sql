-- DiveING: school owner transfer + choose which parts of the school page are shown.
-- Run once in the Supabase SQL editor after 22 and 23. Safe to run again.

alter table public.schools
  add column if not exists show jsonb not null default '{}'::jsonb check (pg_column_size(show) <= 2000);

-- team list now says who the owner is
drop function if exists public.school_team(uuid);
create or replace function public.school_team(p_school uuid)
returns table (user_id uuid, username text, avatar_url text, role text, title text, is_owner boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id, p.username, p.avatar_url, m.role, m.title, (s.owner_id = m.user_id)
  from public.school_members m
  join public.profiles p on p.id = m.user_id
  join public.schools s on s.id = m.school_id
  where m.school_id = p_school
  order by (s.owner_id = m.user_id) desc, (m.role = 'admin') desc, p.username;
$$;
grant execute on function public.school_team(uuid) to anon, authenticated;

-- only the current owner (or a site admin) hands the school over; the new owner becomes a school admin
create or replace function public.school_set_owner(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare cur uuid;
begin
  select owner_id into cur from public.schools where id = p_school;
  if not (public.is_admin() or cur = (select auth.uid()) or (cur is null and public.is_school_admin(p_school))) then
    raise exception 'Only the owner can hand over the school.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Unknown user.'; end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, p_user, 'admin')
    on conflict (school_id, user_id) do update set role = 'admin';
  update public.schools set owner_id = p_user where id = p_school;
end $$;
grant execute on function public.school_set_owner(uuid, uuid) to authenticated;

-- the owner cannot be removed or demoted by other admins
create or replace function public.school_remove_member(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_school_admin(p_school) or p_user = (select auth.uid())) then
    raise exception 'Only school admins can remove people.';
  end if;
  if exists (select 1 from public.schools where id = p_school and owner_id = p_user) then
    raise exception 'The owner cannot be removed. Hand the school over to someone else first.';
  end if;
  delete from public.school_members where school_id = p_school and user_id = p_user;
end $$;

create or replace function public.school_add_member(p_school uuid, p_username text, p_role text default 'member')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  if not public.is_school_admin(p_school) then raise exception 'Only school admins can add people.'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role.'; end if;
  select id into uid from public.profiles where lower(username) = lower(btrim(p_username));
  if uid is null then raise exception 'No user with that name.'; end if;
  if p_role = 'member' and exists (select 1 from public.schools where id = p_school and owner_id = uid) then
    raise exception 'The owner is always an admin.';
  end if;
  insert into public.school_members (school_id, user_id, role) values (p_school, uid, p_role)
  on conflict (school_id, user_id) do update set role = excluded.role;
end $$;
grant execute on function public.school_add_member(uuid, text, text), public.school_remove_member(uuid, uuid) to authenticated;
