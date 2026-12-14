-- =====================================================
-- Social: profile pictures, profile settings, follow / followers, people search
-- Paste into Supabase > SQL Editor > New query > Run
-- (needs the earlier SQL files; safe to run more than once; does not touch spots or schools)
-- =====================================================

-- ---------- 1) new profile fields ----------
alter table public.profiles
  add column if not exists display_name text,
  add column if not exists location text,
  add column if not exists show_cert boolean not null default true,
  add column if not exists show_follow_lists boolean not null default true;

alter table public.profiles drop constraint if exists profiles_display_name_check;
alter table public.profiles add constraint profiles_display_name_check
  check (display_name is null or char_length(display_name) <= 40);
alter table public.profiles drop constraint if exists profiles_location_check;
alter table public.profiles add constraint profiles_location_check
  check (location is null or char_length(location) <= 60);
-- avatar_url holds the file path inside the "avatars" bucket, e.g. <user-id>/1700000000.webp
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_url is null or (char_length(avatar_url) <= 200 and avatar_url not like 'http%'));

create index if not exists follows_following_idx on public.follows (following_id, created_at desc);
create index if not exists follows_follower_idx on public.follows (follower_id, created_at desc);
create index if not exists profiles_username_trgm_idx on public.profiles (lower(username) text_pattern_ops);

-- ---------- 2) profile pictures (bucket "avatars") ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars read" on storage.objects;
create policy "avatars read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars upload" on storage.objects;
create policy "avatars upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars delete" on storage.objects;
create policy "avatars delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

-- ---------- 3) follows: who may see them ----------
-- Before, everybody could read the whole follows table. Now you only see rows that involve you.
-- Everything else (counts, lists of other people) goes through the functions below, which
-- respect the "show my followers and follows" setting.
drop policy if exists "read follows" on public.follows;
drop policy if exists "read own follows" on public.follows;
create policy "read own follows" on public.follows
  for select to authenticated
  using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));

-- only verified (email confirmed) accounts can follow
drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()) and public.is_verified());

drop policy if exists "unfollow as self" on public.follows;
create policy "unfollow as self" on public.follows
  for delete to authenticated
  using (follower_id = (select auth.uid()));

-- ---------- 4) functions ----------
-- One person in a list: only public information
drop function if exists public.search_people(text, int, int);
drop function if exists public.list_follows(uuid, text, int, int);
drop function if exists public.get_profile(text);

create or replace function public.search_people(p_query text default '', p_limit int default 20, p_offset int default 0)
returns table (
  id uuid, username text, display_name text, avatar_url text, bio text,
  cert_level text, activities text[],
  follower_count bigint, is_following boolean, follows_me boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  q text := lower(trim(coalesce(p_query, '')));
  pattern text;
begin
  -- escape LIKE wildcards in what the user typed
  pattern := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
  select p.id, p.username, p.display_name, p.avatar_url, p.bio,
         case when p.show_cert then p.cert_level end,
         p.activities,
         (select count(*) from public.follows f where f.following_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = p.id and f.following_id = me)
  from public.profiles p
  where (me is null or p.id <> me)
    and (q = '' or lower(p.username) like pattern escape '\' or lower(coalesce(p.display_name, '')) like pattern escape '\')
    -- without a search text: suggest people you do not follow yet
    and (q <> '' or me is null or not exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.id))
  order by
    case when q <> '' and lower(p.username) = q then 0
         when q <> '' and lower(p.username) like replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\' then 1
         else 2 end,
    (select count(*) from public.follows f where f.following_id = p.id) desc,
    p.created_at desc
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
end;
$$;

create or replace function public.get_profile(p_username text)
returns table (
  id uuid, username text, display_name text, avatar_url text, bio text, location text,
  cert_level text, cert_agency text, dive_count int, activities text[], created_at timestamptz,
  show_follow_lists boolean,
  post_count bigint, follower_count bigint, following_count bigint,
  is_following boolean, follows_me boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare me uuid := auth.uid();
begin
  return query
  select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.location,
         case when p.show_cert or p.id = me then p.cert_level end,
         case when p.show_cert or p.id = me then p.cert_agency end,
         case when p.show_cert or p.id = me then p.dive_count end,
         p.activities, p.created_at, p.show_follow_lists,
         (select count(*) from public.media m where m.user_id = p.id),
         (select count(*) from public.follows f where f.following_id = p.id),
         (select count(*) from public.follows f where f.follower_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = p.id and f.following_id = me)
  from public.profiles p
  where lower(p.username) = lower(p_username)
  limit 1;
end;
$$;

create or replace function public.list_follows(p_user uuid, p_kind text, p_limit int default 30, p_offset int default 0)
returns table (
  id uuid, username text, display_name text, avatar_url text, bio text,
  cert_level text, activities text[],
  follower_count bigint, is_following boolean, follows_me boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  allowed boolean;
begin
  if p_kind not in ('followers', 'following') then
    raise exception 'kind must be followers or following';
  end if;
  select (pr.show_follow_lists or pr.id = me) into allowed from public.profiles pr where pr.id = p_user;
  if allowed is distinct from true then
    return; -- hidden by the owner (or unknown user): empty list
  end if;
  return query
  select p.id, p.username, p.display_name, p.avatar_url, p.bio,
         case when p.show_cert then p.cert_level end,
         p.activities,
         (select count(*) from public.follows f2 where f2.following_id = p.id),
         exists (select 1 from public.follows f3 where f3.follower_id = me and f3.following_id = p.id),
         exists (select 1 from public.follows f4 where f4.follower_id = p.id and f4.following_id = me)
  from public.follows f
  join public.profiles p
    on p.id = case when p_kind = 'followers' then f.follower_id else f.following_id end
  where case when p_kind = 'followers' then f.following_id else f.follower_id end = p_user
  order by f.created_at desc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
end;
$$;

revoke all on function public.search_people(text, int, int) from public;
revoke all on function public.get_profile(text) from public;
revoke all on function public.list_follows(uuid, text, int, int) from public;
grant execute on function public.search_people(text, int, int) to anon, authenticated;
grant execute on function public.get_profile(text) to anon, authenticated;
grant execute on function public.list_follows(uuid, text, int, int) to anon, authenticated;
