-- =====================================================
-- DiveING: XP, levels and achievements
-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Needs all earlier SQL files (schema, roles, photos-profile, likes-filters, social).
--
-- How it works
--  * XP is calculated from what really exists in the database:
--      spot 50 | review 20 | photo 10 | video 25 | follower 5 | like on your post 2
--    plus a bonus for every achievement you unlock.
--    Delete your post and its XP goes away again, so XP cannot be farmed by repeating.
--  * Achievements are saved the moment they are earned and stay.
--  * Nobody can write XP or achievements from the browser. Only the function
--    sync_progress() does, and it only looks at the real data of the logged-in user.
-- =====================================================

-- ---------- 1) the list of achievements (change numbers here any time) ----------
create table if not exists public.achievement_defs (
  code text primary key,          -- e.g. 'spots_3'
  track text not null,            -- spots | reviews | photos | videos | followers | likes
  tier int not null check (tier between 0 and 5), -- 0 first, 1 bronze, 2 silver, 3 gold, 4 diamond, 5 emerald
  threshold int not null check (threshold > 0),
  bonus_xp int not null check (bonus_xp >= 0)
);

alter table public.achievement_defs enable row level security;
drop policy if exists "read achievement defs" on public.achievement_defs;
create policy "read achievement defs" on public.achievement_defs for select using (true);

insert into public.achievement_defs (code, track, tier, threshold, bonus_xp)
select t.track || '_' || x.tier, t.track, x.tier, t.thresholds[x.tier + 1], (array[25, 100, 250, 500, 1000, 2000])[x.tier + 1]
from (values
  ('spots',     array[1, 20, 50, 100, 250, 500]),
  ('reviews',   array[1, 20, 50, 100, 250, 500]),
  ('photos',    array[1, 20, 50, 100, 250, 500]),
  ('videos',    array[1, 10, 25, 50, 100, 250]),
  ('followers', array[1, 10, 50, 100, 500, 1000]),
  ('likes',     array[1, 25, 100, 250, 1000, 2500])
) as t(track, thresholds)
cross join generate_series(0, 5) as x(tier)
on conflict (code) do update
  set track = excluded.track, tier = excluded.tier, threshold = excluded.threshold, bonus_xp = excluded.bonus_xp;

-- ---------- 2) earned achievements ----------
create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null references public.achievement_defs(code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);
create index if not exists user_achievements_user_idx on public.user_achievements (user_id, earned_at desc);

alter table public.user_achievements enable row level security;
drop policy if exists "read achievements" on public.user_achievements;
create policy "read achievements" on public.user_achievements for select using (true);
-- no insert / update / delete policy on purpose: only sync_progress() writes here
revoke insert, update, delete on public.user_achievements from anon, authenticated;
revoke insert, update, delete on public.achievement_defs from anon, authenticated;

-- ---------- 2b) showcase: up to 3 earned achievements shown on your profile ----------
alter table public.profiles add column if not exists showcase text[] not null default '{}';

create or replace function public.profiles_showcase_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int := coalesce(array_length(new.showcase, 1), 0);
begin
  if tg_op = 'UPDATE' and new.showcase is not distinct from old.showcase then
    return new;
  end if;
  if n > 3 then
    raise exception 'You can show at most 3 achievements.';
  end if;
  if (select count(distinct c) from unnest(new.showcase) as c) <> n then
    raise exception 'Each achievement can only be shown once.';
  end if;
  if exists (
    select 1 from unnest(new.showcase) as c
     where not exists (select 1 from public.user_achievements a where a.user_id = new.id and a.code = c)
  ) then
    raise exception 'You can only show achievements you have earned.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_showcase_guard_trg on public.profiles;
create trigger profiles_showcase_guard_trg
  before insert or update on public.profiles
  for each row execute function public.profiles_showcase_guard();

-- ---------- 3) counting (internal) ----------
create or replace function public.progress_counts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'spots',     (select count(*) from public.spots   where created_by = p_user),
    'reviews',   (select count(*) from public.reviews where user_id = p_user),
    'photos',    (select count(*) from public.media   where user_id = p_user and type = 'image'),
    'videos',    (select count(*) from public.media   where user_id = p_user and type = 'video'),
    'followers', (select count(*) from public.follows where following_id = p_user),
    'likes',     (select count(*) from public.media_likes l
                    join public.media m on m.id = l.media_id
                   where m.user_id = p_user and l.user_id <> p_user)
  );
$$;
revoke all on function public.progress_counts(uuid) from public, anon, authenticated;

-- XP needed to reach a level: 25 * (level - 1) * level   (L2 = 50, L5 = 500, L10 = 2250, L20 = 9500)
create or replace function public.level_start_xp(p_level int)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$ select 25 * (greatest(p_level, 1) - 1) * greatest(p_level, 1) $$;

create or replace function public.level_for_xp(p_xp int)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$ select floor((1 + sqrt(1 + greatest(p_xp, 0) / 6.25)) / 2)::int $$;

-- ---------- 4) read progress of any user ----------
create or replace function public.get_progress(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  c jsonb := public.progress_counts(p_user);
  base int;
  bonus int;
  total int;
  lvl int;
  ach jsonb;
  show text[];
begin
  base := (c->>'spots')::int * 50 + (c->>'reviews')::int * 20 + (c->>'photos')::int * 10
        + (c->>'videos')::int * 25 + (c->>'followers')::int * 5 + (c->>'likes')::int * 2;

  select coalesce(sum(d.bonus_xp), 0)::int,
         coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'earned_at', a.earned_at) order by a.earned_at), '[]'::jsonb)
    into bonus, ach
    from public.user_achievements a
    join public.achievement_defs d on d.code = a.code
   where a.user_id = p_user;

  select coalesce(p.showcase, '{}') into show from public.profiles p where p.id = p_user;

  total := base + bonus;
  lvl := public.level_for_xp(total);

  return jsonb_build_object(
    'xp', total,
    'level', lvl,
    'level_start_xp', public.level_start_xp(lvl),
    'next_level_xp', public.level_start_xp(lvl + 1),
    'counts', c,
    'achievements', ach,
    'showcase', to_jsonb(coalesce(show, '{}'::text[]))
  );
end;
$$;
revoke all on function public.get_progress(uuid) from public;
grant execute on function public.get_progress(uuid) to anon, authenticated;

-- ---------- 5) give out new achievements to the logged-in user ----------
create or replace function public.sync_progress()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  before_p jsonb;
  after_p jsonb;
  c jsonb;
  fresh text[];
begin
  if uid is null then
    return null;
  end if;

  before_p := public.get_progress(uid);
  c := before_p->'counts';

  with ins as (
    insert into public.user_achievements (user_id, code)
    select uid, d.code
      from public.achievement_defs d
     where (c->>d.track)::int >= d.threshold
    on conflict do nothing
    returning code
  )
  select coalesce(array_agg(code), '{}') into fresh from ins;

  after_p := public.get_progress(uid);

  return after_p || jsonb_build_object(
    'old_level', (before_p->>'level')::int,
    'new_achievements', to_jsonb(fresh)
  );
end;
$$;
revoke all on function public.sync_progress() from public, anon;
grant execute on function public.sync_progress() to authenticated;
