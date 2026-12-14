-- DiveING: checks why picture uploads might fail. Run in the Supabase SQL editor (read-only).
-- Every row should say OK. Anything that says MISSING tells you what to run.
select item, case when ok then 'OK' else 'MISSING -> ' || fix end as status
from (
  values
  ('bucket spot-photos', exists (select 1 from storage.buckets where id = 'spot-photos'), 'run photos-profile.sql'),
  ('bucket spot-videos', exists (select 1 from storage.buckets where id = 'spot-videos'), 'run videos-feed.sql'),
  ('table media', to_regclass('public.media') is not null, 'run photos-profile.sql'),
  ('function is_verified()', to_regprocedure('public.is_verified()') is not null, 'run roles.sql'),
  ('function can_upload_media()', to_regprocedure('public.can_upload_media()') is not null, 'run plus.sql (after subscription.sql)'),
  ('function media_quota()', to_regprocedure('public.media_quota()') is not null, 'run plus.sql'),
  ('table media_upload_log', to_regclass('public.media_upload_log') is not null, 'run plus.sql'),
  ('trigger on media', exists (select 1 from pg_trigger where tgrelid = 'public.media'::regclass and tgname = 'media_before_insert_trg' and not tgisinternal), 'run plus.sql'),
  ('policy: insert own media', exists (select 1 from pg_policies where schemaname='public' and tablename='media' and policyname='insert own media'), 'run photos-profile.sql then plus.sql'),
  ('policy: photo upload', exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='spot photos upload'), 'run photos-profile.sql then plus.sql'),
  ('policy: video upload', exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='spot videos upload'), 'run videos-feed.sql then plus.sql'),
  ('table subscriptions', to_regclass('public.subscriptions') is not null, 'run subscription.sql')
) as t(item, ok, fix)
order by ok, item;
