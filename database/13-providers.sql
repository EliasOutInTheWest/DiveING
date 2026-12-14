-- =====================================================
-- DiveING: schools, rentals, shops and tours for every activity
-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Needs schema.sql and activities.sql first.
-- (The table keeps its name "schools"; it now holds every kind of provider.)
-- =====================================================

alter table public.schools add column if not exists provider_type text not null default 'school';

alter table public.schools drop constraint if exists schools_provider_type_check;
alter table public.schools add constraint schools_provider_type_check
  check (provider_type in ('school', 'rental', 'shop', 'tours'));

create index if not exists schools_provider_type_idx on public.schools (provider_type);

-- all existing rows stay "school". Check:
-- select provider_type, count(*) from public.schools group by 1;
