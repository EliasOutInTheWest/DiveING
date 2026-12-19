-- DiveING: school page designer (colours, fonts, background picture). Run once in the Supabase SQL editor after 22.
alter table public.schools
  add column if not exists theme jsonb not null default '{}'::jsonb check (pg_column_size(theme) <= 4000),
  add column if not exists bg_path text check (bg_path is null or char_length(bg_path) <= 200);
