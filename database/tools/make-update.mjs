// Builds database/update-all.sql: node database/tools/make-update.mjs
//
// One file for a project that is already running. It looks what is missing and only adds that:
//   14 to 24  each one is skipped when its tables / columns are already there (nothing is changed then)
//   25 and up always run, they are safe to run again
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const table = (t) => `to_regclass('public.${t}') is null`;
const column = (t, c) => `not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = '${t}' and column_name = '${c}')`;

// when does a file have to run?
const MISSING = {
  14: table('achievement_defs'),
  16: table('subscriptions'),
  17: `${table('media_upload_log')} or ${column('media', 'posted_with_plus')}`,
  18: `${table('gear_items')} or ${table('fish_sightings')}`,
  19: `${table('school_offers')} or ${table('school_photos')}`,
  20: `${table('messages')} or ${table('user_blocks')}`,
  21: column('media', 'is_private'),
  22: `${table('school_follows')} or ${column('schools', 'tagline')}`,
  23: column('schools', 'theme'),
  24: `${column('schools', 'show')} or coalesce(pg_get_function_result(to_regprocedure('public.school_team(uuid)')) not like '%is_owner%', true)`,
};

const files = readdirSync(dir).filter((f) => /^\d\d-.*\.sql$/.test(f)).sort();
let out = `-- =====================================================
-- DiveING: brings a running project up to date with ONE file
-- Paste everything into Supabase > SQL Editor > New query > Run
--
-- It checks which of the older updates are missing and adds only those, then installs the newest ones
-- (approval by an admin, posts without an account, likes on reviews, 24 activities).
-- Nothing is deleted. Safe to run more than once. If something fails, nothing at all is changed.
-- Made by database/tools/make-update.mjs, do not edit by hand.
-- =====================================================
begin;

`;
for (const f of files) {
  const n = Number(f.slice(0, 2));
  const sql = readFileSync(join(dir, f), 'utf8').trim();
  if (MISSING[n]) {
    const tag = `$file${n}$`;
    if (sql.includes(tag)) throw new Error(`${f} contains ${tag}`);
    out += `-- ---------- ${f} (only when it is missing) ----------\ndo $check$\nbegin\n  if ${MISSING[n]} then\n    execute ${tag}\n${sql}\n${tag};\n  end if;\nend $check$;\n\n`;
  } else if (n >= 25) {
    out += `-- ---------- ${f} ----------\n${sql}\n\n`;
  }
}
out += `commit;

-- the answer you should see: everything = true
select ${column('media', 'is_private').replace('not ', '')} as private_posts,
       to_regclass('public.review_likes') is not null as review_likes,
       to_regclass('public.guest_posts') is not null as guest_posts,
       public.known_activity('rowing') as sports;
`;
writeFileSync(join(dir, 'update-all.sql'), out);
console.log('update-all.sql', out.split('\n').length, 'lines');
