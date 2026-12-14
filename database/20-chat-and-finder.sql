-- DiveING: chat between people + diver finder
-- Run once in the Supabase SQL editor (after social.sql). Safe to run again.

-- ---------- finder fields on profiles (people choose to be found: default OFF) ----------
alter table public.profiles
  add column if not exists birth_year smallint check (birth_year is null or birth_year between 1900 and 2100),
  add column if not exists in_finder boolean not null default false,
  add column if not exists allow_dms boolean not null default true,
  add column if not exists looking_for text check (looking_for is null or char_length(looking_for) <= 120);

-- ---------- blocking ----------
create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
drop policy if exists "see own blocks" on public.user_blocks;
create policy "see own blocks" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
drop policy if exists "block someone" on public.user_blocks;
create policy "block someone" on public.user_blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
drop policy if exists "unblock someone" on public.user_blocks;
create policy "unblock someone" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create or replace function public.can_message(p_to uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_to <> (select auth.uid())
     and coalesce((select allow_dms from public.profiles where id = p_to), false)
     and not exists (select 1 from public.user_blocks b
                      where (b.blocker_id = p_to and b.blocked_id = (select auth.uid()))
                         or (b.blocker_id = (select auth.uid()) and b.blocked_id = p_to));
$$;
grant execute on function public.can_message(uuid) to authenticated;

-- ---------- messages ----------
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at desc);
create index if not exists messages_inbox_idx on public.messages (recipient_id, read_at, created_at desc);
alter table public.messages enable row level security;

drop policy if exists "read my messages" on public.messages;
create policy "read my messages" on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
drop policy if exists "send a message" on public.messages;
create policy "send a message" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_verified() and public.can_message(recipient_id));
-- no update / delete policies: messages can not be changed (read marks go through chat_mark_read)

create or replace function public.messages_rate_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.body := btrim(new.body);
  if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Slow down a little, you are sending too fast.';
  end if;
  return new;
end $$;
drop trigger if exists messages_rate_limit_trg on public.messages;
create trigger messages_rate_limit_trg before insert on public.messages for each row execute function public.messages_rate_limit();

create or replace function public.chat_mark_read(p_other uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.messages set read_at = now()
   where recipient_id = (select auth.uid()) and sender_id = p_other and read_at is null;
$$;

create or replace function public.chat_unread_count()
returns int language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int from public.messages where recipient_id = (select auth.uid()) and read_at is null;
$$;

create or replace function public.chat_threads()
returns table (other_id uuid, username text, avatar_url text, last_body text, last_at timestamptz, last_from_me boolean, unread bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  with me as (select (select auth.uid()) as id),
  last_msg as (
    select distinct on (case when m.sender_id = me.id then m.recipient_id else m.sender_id end)
           case when m.sender_id = me.id then m.recipient_id else m.sender_id end as other_id,
           m.body, m.created_at, (m.sender_id = me.id) as from_me
    from public.messages m, me
    where m.sender_id = me.id or m.recipient_id = me.id
    order by case when m.sender_id = me.id then m.recipient_id else m.sender_id end, m.created_at desc
  )
  select l.other_id, p.username, p.avatar_url, l.body, l.created_at, l.from_me,
         (select count(*) from public.messages x, me where x.sender_id = l.other_id and x.recipient_id = me.id and x.read_at is null)
  from last_msg l join public.profiles p on p.id = l.other_id
  order by l.created_at desc limit 100;
$$;

create or replace function public.block_user(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.user_blocks (blocker_id, blocked_id) values ((select auth.uid()), p_user) on conflict do nothing;
$$;
create or replace function public.unblock_user(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.user_blocks where blocker_id = (select auth.uid()) and blocked_id = p_user;
$$;
create or replace function public.is_blocked_by_me(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_blocks where blocker_id = (select auth.uid()) and blocked_id = p_user);
$$;

-- ---------- diver finder ----------
create or replace function public.find_divers(
  p_min_dives int default null, p_max_dives int default null,
  p_area text default null, p_min_age int default null, p_max_age int default null,
  p_level text default null, p_activity text default null,
  p_sort text default 'recommended', p_limit int default 30, p_offset int default 0)
returns table (id uuid, username text, display_name text, avatar_url text, bio text, location text,
               cert_level text, dive_count int, age int, activities text[], looking_for text, allow_dms boolean, score int)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  me uuid := (select auth.uid());
  my_acts text[];
  my_loc text;
begin
  if me is null or not public.is_verified() then return; end if;
  select pr.activities, lower(btrim(pr.location)) into my_acts, my_loc from public.profiles pr where pr.id = me;
  return query
  select * from (
    select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.location,
           case when p.show_cert then p.cert_level end as cert_level,
           case when p.show_cert then p.dive_count end as dive_count,
           case when p.birth_year is not null then extract(year from now())::int - p.birth_year end as age,
           p.activities, p.looking_for, p.allow_dms,
           ( coalesce(cardinality(array(select unnest(p.activities) intersect select unnest(coalesce(my_acts, '{}')))), 0) * 2
             + case when my_loc is not null and lower(btrim(p.location)) = my_loc then 5 else 0 end )::int as score
    from public.profiles p
    where p.in_finder and p.id <> me
      and not exists (select 1 from public.user_blocks b where (b.blocker_id = p.id and b.blocked_id = me) or (b.blocker_id = me and b.blocked_id = p.id))
      and (p_area is null or btrim(p_area) = '' or p.location ilike '%' || btrim(p_area) || '%')
      and (p_activity is null or p_activity = '' or p_activity = any(p.activities))
      and (p_level is null or p_level = '' or (p.show_cert and p.cert_level = p_level))
      and (p_min_dives is null or (p.show_cert and p.dive_count >= p_min_dives))
      and (p_max_dives is null or (p.show_cert and p.dive_count <= p_max_dives))
      and (p_min_age is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year >= p_min_age))
      and (p_max_age is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year <= p_max_age))
  ) t
  order by case when p_sort = 'recommended' then t.score end desc nulls last,
           case when p_sort = 'dives' then t.dive_count end desc nulls last,
           t.username
  limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
end $$;

grant execute on function public.chat_mark_read(uuid), public.chat_unread_count(), public.chat_threads(),
  public.block_user(uuid), public.unblock_user(uuid), public.is_blocked_by_me(uuid),
  public.find_divers(int, int, text, int, int, text, text, text, int, int) to authenticated;
