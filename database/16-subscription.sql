-- =====================================================
-- DiveING Plus: subscription ($1.99 / month, 14 days free)
-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Needs all earlier SQL files (esp. photos-profile.sql and videos-feed.sql).
--
-- Who can do what
--   not logged in ..... look at the map and the feed
--   registered ........ + add spots, + write reviews, follow people   (as before)
--   Plus (trial/paid) . + post photos and videos
--   admins ............ everything, no subscription needed
--
-- When a subscription ends, the photos and videos of that user are deleted
-- after 30 days (a daily job in the app does this, see /api/cron/purge).
-- Spots and reviews are never deleted. Subscribing again within the 30 days
-- keeps everything.
-- =====================================================

-- ---------- 1) subscriptions (written ONLY by the Stripe webhook) ----------
create table if not exists public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'none',   -- none | trialing | active | past_due | canceled | unpaid | incomplete ...
  had_trial boolean not null default false, -- one free trial per person
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  ended_at timestamptz,                  -- when the access stopped (null while it works)
  last_event_at timestamptz not null default 'epoch',
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
-- no insert / update / delete policy on purpose
revoke insert, update, delete on public.subscriptions from anon, authenticated;

-- ---------- 2) does a status give access? ----------
-- past_due = the card failed, Stripe is still trying again: access stays for now
create or replace function public.status_has_access(p_status text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$ select p_status in ('trialing', 'active', 'past_due') $$;

-- may the logged-in user post photos / videos?  (admin, or trial / paid subscription)
create or replace function public.has_media_access()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin()
      or exists (
        select 1 from public.subscriptions s
         where s.user_id = (select auth.uid())
           and public.status_has_access(s.status)
      );
$$;
grant execute on function public.has_media_access() to authenticated;
revoke execute on function public.has_media_access() from anon, public;

-- ---------- 3) the rules for posting ----------
drop policy if exists "insert own media" on public.media;
create policy "insert own media" on public.media
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_verified()
    and public.has_media_access()
    and storage_path like (select auth.uid())::text || '/%'
    and (poster_path is null or poster_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "spot photos upload" on storage.objects;
create policy "spot photos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
    and public.has_media_access()
  );

drop policy if exists "spot videos upload" on storage.objects;
create policy "spot videos upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_verified()
    and public.has_media_access()
  );

-- ---------- 4) what the app shows (plan, trial end, purge date) ----------
create or replace function public.my_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  s public.subscriptions;
  adm boolean;
begin
  if uid is null then
    return jsonb_build_object('registered', false, 'admin', false, 'can_post_media', false, 'status', 'none');
  end if;
  adm := public.is_admin();
  select * into s from public.subscriptions where user_id = uid;
  return jsonb_build_object(
    'registered', true,
    'admin', adm,
    'status', coalesce(s.status, 'none'),
    'can_post_media', adm or (s.user_id is not null and public.status_has_access(s.status)),
    'had_trial', coalesce(s.had_trial, false),
    'trial_end', s.trial_end,
    'current_period_end', s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'ended_at', s.ended_at,
    'purge_at', case when s.ended_at is not null and not public.status_has_access(s.status)
                     then s.ended_at + interval '30 days' end
  );
end;
$$;
grant execute on function public.my_access() to authenticated;
revoke execute on function public.my_access() from anon, public;

-- ---------- 5) called by the Stripe webhook only (service role) ----------
create or replace function public.apply_subscription(
  p_user uuid,
  p_customer text,
  p_subscription text,
  p_status text,
  p_trial_end timestamptz,
  p_period_end timestamptz,
  p_cancel_at_end boolean,
  p_event_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.subscriptions as s
    (user_id, stripe_customer_id, stripe_subscription_id, status, had_trial, trial_end,
     current_period_end, cancel_at_period_end, ended_at, last_event_at, updated_at)
  values
    (p_user, p_customer, p_subscription, p_status, p_trial_end is not null, p_trial_end,
     p_period_end, coalesce(p_cancel_at_end, false),
     case when public.status_has_access(p_status) then null else now() end,
     p_event_at, now())
  on conflict (user_id) do update set
    stripe_customer_id     = coalesce(excluded.stripe_customer_id, s.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    status                 = excluded.status,
    had_trial              = s.had_trial or excluded.had_trial,
    trial_end              = coalesce(excluded.trial_end, s.trial_end),
    current_period_end     = excluded.current_period_end,
    cancel_at_period_end   = excluded.cancel_at_period_end,
    ended_at               = case when public.status_has_access(excluded.status) then null
                                  else coalesce(s.ended_at, now()) end,
    last_event_at          = excluded.last_event_at,
    updated_at             = now()
  where s.last_event_at <= excluded.last_event_at;   -- ignore events that arrive late
end;
$$;
revoke all on function public.apply_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  to service_role;

-- ---------- 6) who is due for the 30-day clean-up? (service role only) ----------
create or replace function public.users_due_for_purge(p_limit int default 20)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.user_id
    from public.subscriptions s
   where s.ended_at is not null
     and s.ended_at < now() - interval '30 days'
     and not public.status_has_access(s.status)
     and exists (select 1 from public.media m where m.user_id = s.user_id)
     and not exists (select 1 from public.admins a where a.user_id = s.user_id)
   order by s.ended_at
   limit greatest(p_limit, 1);
$$;
revoke all on function public.users_due_for_purge(int) from public, anon, authenticated;
grant execute on function public.users_due_for_purge(int) to service_role;
