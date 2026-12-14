-- =====================================================
-- Security check + hardening for DiveING
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run more than once.
--
-- 1) turns on Row Level Security (RLS) for every table in "public" that has it off
--    (tables that belong to an extension, like PostGIS' spatial_ref_sys, are skipped:
--     you are not allowed to change those, and they only hold public reference data)
-- 2) fixes "mutable search_path" on our own functions
-- 3) shows you the result: the last query must return NO rows with rls_on = false
--    except spatial_ref_sys
-- =====================================================

do $$
declare
  r record;
begin
  -- 1) RLS on for every normal table that has it off
  for r in
    select c.oid, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('alter table public.%I enable row level security', r.relname);
    raise notice 'RLS turned on for table: %', r.relname;
  end loop;

  -- 2) fixed search_path for our own functions that have none
  for r in
    select p.oid::regprocedure as fn
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) x where x like 'search_path=%'))
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('alter function %s set search_path = public, pg_temp', r.fn);
    raise notice 'search_path fixed for function: %', r.fn;
  end loop;
end
$$;

-- 3) report: every table in "public" and whether RLS is on
select c.relname as table_name,
       c.relrowsecurity as rls_on,
       exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') as belongs_to_extension
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by rls_on, table_name;
