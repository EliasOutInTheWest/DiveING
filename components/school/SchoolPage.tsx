'use client';

import Glyph from '@/components/Glyph';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/social/Avatar';
import SchoolPro from '@/components/school/SchoolPro';
import { activityOf } from '@/lib/activities';
import { resizeImage } from '@/lib/image';
import { mediaThumbUrl } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import type { Spot } from '@/lib/types';
import './school-page.css';
import { later, locale, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';
import { levelName } from '@/lib/fields';

type School = {
  id: string; name: string; description: string | null; lat: number; lng: number; website: string | null; phone: string | null; email: string | null;
  address?: string | null; hours?: string | null; languages?: string | null; activity?: string | null;
  tagline?: string | null; badges?: string[] | null; services?: string[] | null; founded_year?: number | null;
  accent?: string | null; logo_path?: string | null; cover_path?: string | null; bg_path?: string | null; theme?: Theme | null; show?: Record<string, boolean> | null;
};
type Offer = { id: string; kind: 'course' | 'dropin'; title: string; description: string | null; price: number | null; currency: string; duration: string | null; schedule: string | null; dates: string[]; category?: string | null; level_label?: string | null };
type Member = { user_id: string; username: string; avatar_url: string | null; role: string; title?: string | null; is_owner?: boolean };
type SchoolPhoto = { id: string; spot_id: string | null; path: string };
type Theme = {
  acc?: string; bg?: string; card?: string; ink?: string; muted?: string; hero?: string; heroInk?: string; btn?: string; btnInk?: string;
  field?: string; fieldInk?: string; fieldLine?: string; radius?: number; font?: string; veil?: number;
};
type Design = { show: Record<string, boolean>; theme: Theme; accent: string; logo: string | null; cover: string | null; bg: string | null };
type Stats = { followers: number; alumni: number; i_follow: boolean; i_trained: boolean };

const BUCKET = 'school-photos';
const pub = (p: string) => supabase.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
const CATS = [['all', later('All')], ['scuba', later('Scuba')], ['tec', later('Tec')], ['freediving', later('Freediving')], ['snorkel', later('Snorkel & more')], ['other', later('Other')]] as const;
const ACCENTS = [['teal', '#3ed6d0'], ['ocean', '#5aaeff'], ['coral', '#ff8a73'], ['violet', '#b39dfa'], ['forest', '#5fe08b'], ['sun', '#fbc531']] as const;
const FONTS: Record<string, [string, string]> = {
  sans: [later('Clean'), 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'],
  serif: [later('Classic'), 'Georgia, "Times New Roman", serif'],
  rounded: [later('Friendly'), '"Trebuchet MS", "Segoe UI", Verdana, sans-serif'],
  mono: [later('Technical'), 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'],
};
const PRESETS: [string, Theme][] = [
  [later('Ocean'), {}],
  [later('Night dive'), { bg: '#0b1620', card: '#13222f', ink: '#e8f1f6', muted: '#8fa6b5', hero: '#050d14', btn: '#3ed6d0', btnInk: '#06302e', field: '#0b1620', fieldInk: '#e8f1f6', fieldLine: '#2a4152', acc: '#3ed6d0' }],
  [later('Sunny reef'), { bg: '#fff6e6', card: '#ffffff', ink: '#3a2a12', muted: '#8a7352', hero: '#e8590c', btn: '#e8590c', btnInk: '#ffffff', acc: '#ffd43b', radius: 24, font: 'rounded' }],
  [later('Kelp forest'), { bg: '#e7f2e9', card: '#ffffff', ink: '#12301d', muted: '#587a63', hero: '#0f3d24', btn: '#0f3d24', acc: '#5fe08b', font: 'serif' }],
  [later('Minimal'), { bg: '#ffffff', card: '#f6f6f6', ink: '#111111', muted: '#6b6b6b', hero: '#111111', btn: '#111111', acc: '#ffffff', radius: 6, field: '#ffffff', fieldLine: '#cccccc' }],
  [later('Coral'), { bg: '#fff0ec', card: '#ffffff', ink: '#3d0f06', muted: '#8a5a50', hero: '#c2410c', btn: '#c2410c', acc: '#ff8a73', radius: 28, font: 'rounded' }],
];
const money = (n: number | null, cur: string) => {
  if (n === null) return tr('Ask');
  try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch { return `${n} ${cur}`; }
};
const todayStr = () => new Date().toISOString().slice(0, 10);
const csv = (s: string, max: number) => s.split(',').map((x) => x.trim()).filter(Boolean).slice(0, max);

export default function SchoolPage({ id }: { id: string }) {
  useLang();
  const { user, isVerified } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [team, setTeam] = useState<Member[]>([]);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [favSpots, setFavSpots] = useState<{ spot_id: string; note: string | null }[]>([]);
  const [photos, setPhotos] = useState<SchoolPhoto[]>([]);
  const [spotImg, setSpotImg] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<Stats>({ followers: 0, alumni: 0, i_follow: false, i_trained: false });
  const [role, setRole] = useState<string | null>(null);
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [design, setDesign] = useState<Design | null>(null);
  const [msg, setMsg] = useState('');

  const isAdmin = role === 'admin';

  const load = useCallback(async () => {
    const [sc, of, tm, sp, fs, ph, st, r] = await Promise.all([
      supabase.from('schools').select('*').eq('id', id).maybeSingle(),
      supabase.from('school_offers').select('*').eq('school_id', id).order('created_at'),
      supabase.rpc('school_team', { p_school: id }),
      supabase.from('spots').select('id,name,description,lat,lng,max_depth_m,level,best_season,country_code,activity').limit(3000),
      supabase.from('school_spots').select('spot_id,note').eq('school_id', id),
      supabase.from('school_photos').select('id,spot_id,path').eq('school_id', id).order('created_at', { ascending: false }).limit(60),
      supabase.rpc('school_stats', { p_school: id }),
      user ? supabase.rpc('school_my_role', { p_school: id }) : Promise.resolve({ data: null }),
    ]);
    if (!sc.data) { setState('missing'); return; }
    setSchool(sc.data as School);
    setState('ok');
    setOffers((of.data ?? []) as Offer[]);
    setTeam((tm.data ?? []) as Member[]);
    setSpots((sp.data ?? []) as Spot[]);
    const favs = (fs.data ?? []) as { spot_id: string; note: string | null }[];
    setFavSpots(favs);
    const phs = (ph.data ?? []) as SchoolPhoto[];
    setPhotos(phs);
    const s = (Array.isArray(st.data) ? st.data[0] : st.data) as Stats | null;
    if (s) setStats({ followers: Number(s.followers), alumni: Number(s.alumni), i_follow: !!s.i_follow, i_trained: !!s.i_trained });
    setRole((r.data as string | null) ?? null);
    // one picture per favourite spot: the school's own photo first, then a diver's post
    const img: Record<string, string> = {};
    for (const p of phs) if (p.spot_id && !img[p.spot_id]) img[p.spot_id] = pub(p.path);
    const missing = favs.map((f) => f.spot_id).filter((x) => !img[x]);
    if (missing.length) {
      const { data: m } = await supabase.from('media').select('spot_id,type,storage_path,poster_path').in('spot_id', missing).eq('type', 'image').order('created_at', { ascending: false }).limit(60);
      for (const row of (m ?? []) as { spot_id: string }[]) {
        const u = mediaThumbUrl(row as never);
        if (u && !img[row.spot_id]) img[row.spot_id] = u;
      }
    }
    setSpotImg(img);
  }, [id, user]);
  useEffect(() => { load(); }, [load]);

  const spotById = useMemo(() => new Map(spots.map((s) => [s.id, s])), [spots]);
  const courses = offers.filter((o) => o.kind === 'course');
  const shownCourses = courses.filter((o) => cat === 'all' || (o.category ?? 'other') === cat);
  const usedCats = new Set(courses.map((o) => o.category ?? 'other'));
  const events = offers
    .filter((o) => o.kind === 'dropin')
    .flatMap((o) => (o.dates?.length ? o.dates.map((d) => ({ o, d })) : [{ o, d: '' }]))
    .filter((e) => !e.d || e.d >= todayStr())
    .sort((a, b) => (a.d || '9').localeCompare(b.d || '9'));
  const lead = team.find((t) => t.is_owner) ?? team.find((t) => t.role === 'admin');

  async function toggle(table: 'school_follows' | 'school_alumni', on: boolean) {
    if (!user) { setMsg(tr('Please sign in first.')); return; }
    if (!isVerified) { setMsg(tr('Please confirm your email first.')); return; }
    setMsg('');
    const q = on
      ? supabase.from(table).delete().eq('school_id', id).eq('user_id', user.id)
      : supabase.from(table).insert({ school_id: id, user_id: user.id });
    const { error } = await q;
    if (error) setMsg(error.message.includes('does not exist') ? tr('This is not available right now.') : tr(error.message));
    else load();
  }

  if (state === 'loading') return <p className="p-6 text-sm text-gray-500">{tr('Loading…')}</p>;
  if (!school || state === 'missing') return <p className="p-6 text-sm text-gray-600">{trx('School not found. <1>Back to the map</1>', [<Link href="/map" className="underline" />])}</p>;

  const act = activityOf(school.activity);
  const d: Design = design ?? { show: school.show ?? {}, theme: school.theme ?? {}, accent: school.accent ?? 'teal', logo: school.logo_path ?? null, cover: school.cover_path ?? null, bg: school.bg_path ?? null };
  const t = d.theme;
  const on = (k: string) => d.show[k] !== false;
  const vars: Record<string, string> = {};
  const put = (k: string, v: string | number | undefined, unit = '') => { if (v !== undefined && v !== '') vars[k] = `${v}${unit}`; };
  put('--acc', t.acc); put('--bg', t.bg); put('--card', t.card); put('--ink', t.ink); put('--muted', t.muted); put('--hero', t.hero); put('--hero-ink', t.heroInk);
  put('--btn', t.btn); put('--btn-ink', t.btnInk); put('--field', t.field); put('--field-ink', t.fieldInk); put('--field-line', t.fieldLine);
  put('--r', t.radius, 'px'); if (t.veil !== undefined) vars['--veil'] = String(t.veil / 100);
  if (t.font && FONTS[t.font]) vars['--font'] = FONTS[t.font][1];
  if (t.bg) { vars['--line'] = `color-mix(in srgb, ${t.ink ?? '#12212c'} 14%, ${t.card ?? '#fff'})`; vars['--soft'] = `color-mix(in srgb, ${t.ink ?? '#12212c'} 6%, ${t.card ?? '#fff'})`; }
  if (d.bg) vars['--bgimg'] = `url(${pub(d.bg)})`;
  const book = () => document.getElementById('sp-courses')?.scrollIntoView({ behavior: 'smooth' });
  const join = (title: string, d: string) =>
    school.email ? `mailto:${school.email}?subject=${encodeURIComponent(tr('Join: {title}{x}', { title, x: d ? ' – ' + d : '' }))}` : school.website ?? '#';

  return (
    <div className="sp" data-accent={d.accent} style={vars as React.CSSProperties}>
      <section className="sp-hero">
        {d.cover && <div className="sp-hero-cover" style={{ backgroundImage: `url(${pub(d.cover)})` }} />}
        <div className="sp-hero-in">
          <div className="sp-logo">
            {d.logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={pub(d.logo)} alt="" /> : school.name.charAt(0).toUpperCase()}
          </div>
          <div className="sp-head">
            <div className="sp-badges">
              {(school.badges ?? []).map((b) => <span key={b} className="sp-badge">{b}</span>)}
              {school.founded_year ? <span className="sp-badge">{tr('Since {foundedyear}', { foundedyear: school.founded_year })}</span> : null}
            </div>
            <h1 className="sp-name">{school.name}</h1>
            {school.tagline && <p className="sp-tag">{school.tagline}</p>}
            <div className="sp-stats"><span className="inline-flex items-center gap-1.5"><Glyph name={act.value} size={16} /> {act.provider}</span>{on('stats') && <><span>{tr('{followers} followers', { followers: stats.followers })}</span><span>{tr('{alumni} trained here', { alumni: stats.alumni })}</span></>}</div>
          </div>
          <div className="sp-cta">
            {on('courses') && <button className="sp-btn acc" onClick={book}>{tr('Book a course')}</button>}
            {on('follow') && <button className="sp-btn" onClick={() => toggle('school_follows', stats.i_follow)}>{stats.i_follow ? tr('✓ Following') : tr('+ Follow')}</button>}
            <Link className="sp-btn" href={`/map?school=${school.id}`}>{tr('View on map')}</Link>
          </div>
        </div>
      </section>

      <div className="sp-body">
        {msg && <p className="mx-auto mb-3 max-w-5xl rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">{msg}</p>}
        {isAdmin && edit && <Branding school={school} design={d} setDesign={setDesign} team={team} reload={load} library={photos.map((p) => p.path)} onDone={() => { setEdit(false); setDesign(null); load(); }} />}

        <div className="sp-grid">
          <div>
            {on('about') && school.description && <div className="sp-card"><h2>{tr('About')}</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{school.description}</p></div>}

            {on('courses') && <div className="sp-card" id="sp-courses">
              <div className="sp-row"><h2>{tr('Courses')}</h2><span className="sp-sub">{tr('{courses} available', { courses: courses.length })}</span></div>
              {courses.length > 1 && (
                <div className="sp-chips">
                  {CATS.filter(([k]) => k === 'all' || usedCats.has(k)).map(([k, l]) => (
                    <button key={k} className="sp-chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{tr(l)}</button>
                  ))}
                </div>
              )}
              {shownCourses.length === 0 && <p className="sp-empty">{courses.length ? tr('No courses in this group.') : tr('No courses listed yet.')}</p>}
              {shownCourses.map((o) => (
                <div key={o.id} className="sp-offer">
                  <button className="sp-offer-top" onClick={() => setOpen(open === o.id ? null : o.id)}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="sp-offer-title">{o.title}</span>
                      {o.description && <span className="sp-offer-desc" style={{ display: 'block' }}>{o.description.length > 90 && open !== o.id ? o.description.slice(0, 90) + '…' : o.description}</span>}
                    </span>
                    {o.level_label && <span className="sp-level">{o.level_label}</span>}
                    <span className="sp-price">{money(o.price, o.currency)}</span>
                  </button>
                  {open === o.id && (
                    <div className="sp-offer-more">
                      {o.duration && <div>⏱ {o.duration}</div>}
                      {o.schedule && <div className="flex items-center gap-1.5"><Glyph name="calendar" size={15} /> {o.schedule}</div>}
                      <a className="sp-btn acc mt-2" style={{ marginTop: 8 }} href={join(o.title, '')}>{tr('Ask about this course')}</a>
                    </div>
                  )}
                </div>
              ))}
            </div>}

            {on('spots') && favSpots.length > 0 && (
              <div className="sp-card">
                <h2>{tr('Our favourite spots')}</h2>
                <div className="sp-spots">
                  {favSpots.map((f) => {
                    const s = spotById.get(f.spot_id);
                    if (!s) return null;
                    const a = activityOf(s.activity);
                    return (
                      <Link key={f.spot_id} href={`/map?spot=${s.id}`} className="sp-spot">
                        <div className="sp-spot-img" style={spotImg[s.id] ? { backgroundImage: `url(${spotImg[s.id]})` } : undefined} />
                        <div className="sp-spot-t">
                          <b>{s.name}</b>
                          <span>{[a.spot, s.max_depth_m ? `${s.max_depth_m} m` : null, levelName(s.level)].filter(Boolean).join(' · ')}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {on('events') && <div className="sp-card">
              <h2>{tr('Events & drop-in dates')}</h2>
              {events.length === 0 && <p className="sp-empty">{tr('No upcoming dates. Follow the school to see new ones.')}</p>}
              {events.slice(0, 12).map(({ o, d }, i) => {
                const dt = d ? new Date(d + 'T12:00:00') : null;
                return (
                  <div key={o.id + d + i} className="sp-event">
                    <div className="sp-date">{dt ? <><span>{dt.toLocaleDateString(locale(), { month: 'short' }).toUpperCase()}</span><b>{dt.getDate()}</b></> : <b>{tr('Any')}</b>}</div>
                    <div className="sp-event-t"><b>{o.title}</b><span>{[o.schedule, o.duration, o.price !== null ? money(o.price, o.currency) : null].filter(Boolean).join(' · ')}</span></div>
                    <a className="sp-btn line" href={join(o.title, d)}>{tr('Join')}</a>
                  </div>
                );
              })}
            </div>}

            {on('photos') && photos.length > 0 && (
              <div className="sp-card">
                <h2>{tr('Photos')}</h2>
                <div className="sp-gallery">
                  {photos.map((p) => <a key={p.id} href={pub(p.path)} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={pub(p.path)} alt="" loading="lazy" /></a>)}
                </div>
              </div>
            )}
          </div>

          <aside>
            <div className="sp-card">
              {on('map') && <div className="sp-map"><span className="sp-pin" /></div>}
              <ul className="sp-info">
                {on('address') && school.address && <li><Glyph name="pin" size={18} /> <span>{school.address}</span></li>}
                {on('phone') && school.phone && <li><Glyph name="phone" size={18} /> <a href={`tel:${school.phone}`}>{school.phone}</a></li>}
                {on('email') && school.email && <li><Glyph name="mail" size={18} /> <a href={`mailto:${school.email}`}>{school.email}</a></li>}
                {on('hours') && school.hours && <li><Glyph name="clock" size={18} /> <span className="whitespace-pre-line">{school.hours}</span></li>}
                {on('languages') && school.languages && <li><Glyph name="speech" size={18} /> <span>{school.languages}</span></li>}
              </ul>
              <Link className="sp-btn dark" style={{ marginTop: 12, display: 'flex' }} href={`/map?school=${school.id}`}>{tr('Open on the map')}</Link>
              {on('website') && school.website && <a className="sp-btn line" style={{ marginTop: 8, display: 'flex' }} href={school.website} target="_blank" rel="noreferrer">{tr('Visit website')}</a>}
            </div>

            {on('shop') && (school.services ?? []).length > 0 && (
              <div className="sp-card"><h2>{tr('At the shop')}</h2><div className="sp-tags">{(school.services ?? []).map((s) => <span key={s} className="sp-tag-pill">{s}</span>)}</div></div>
            )}

            {on('team') && team.length > 0 && (
              <div className="sp-card">
                <h2>{tr('The team')}</h2>
                <div className="sp-team">
                  {team.map((m) => (
                    <Link key={m.user_id} href={`/u/${m.username}`} className="sp-person">
                      <Avatar name={m.username} path={m.avatar_url} size={40} />
                      <span><b>{m.username}</b><span>{m.title || (m.is_owner ? tr('Owner') : m.role === 'admin' ? tr('School admin') : tr('Team'))}</span></span>
                    </Link>
                  ))}
                </div>
                {on('message') && lead && <Link className="sp-btn dark" style={{ marginTop: 12, display: 'flex' }} href={`/chat?with=${lead.username}`}>{tr('Message the school')}</Link>}
              </div>
            )}

            {on('trained') && <div className="sp-card sp-trained">
              <h2>{tr('Trained at {name}?', { name: school.name })}</h2>
              <p>{tr('Add it to your profile so other divers see where you learned.')}</p>
              <button className="sp-btn acc" style={{ width: '100%' }} onClick={() => toggle('school_alumni', stats.i_trained)}>{stats.i_trained ? tr('✓ On my profile') : tr('Add to my profile')}</button>
            </div>}
          </aside>
        </div>

        {isAdmin && (
          <div className="mx-auto mt-4 max-w-5xl">
            <div className="sp-card sp-manage">
              <div className="sp-row"><h2>{tr('Manage this page')}</h2><button className="sp-btn dark" onClick={() => setEdit((v) => !v)}>{edit ? tr('Close designer') : tr('🎨 Design this page')}</button></div>
              <p className="sp-sub">{tr('Courses, drop-ins, favourite spots, photos and team are managed below.')}</p>
              <div className="mt-3"><SchoolPro schoolId={id} spots={spots} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- page designer (school admins) ----------
const COLOR_FIELDS: [keyof Theme, string, string][] = [
  ['bg', later('Page background'), '#eef3f6'], ['card', later('Cards'), '#ffffff'], ['ink', later('Text'), '#12212c'], ['muted', later('Small text'), '#5b6e7b'],
  ['hero', later('Header colour'), '#0a2234'], ['heroInk', later('Header text'), '#ffffff'], ['acc', later('Accent / highlights'), '#3ed6d0'],
  ['btn', later('Buttons'), '#0a2234'], ['btnInk', later('Button text'), '#ffffff'],
  ['field', later('Text fields'), '#ffffff'], ['fieldInk', later('Text field text'), '#12212c'], ['fieldLine', later('Text field border'), '#cfdbe3'],
];

const SHOW_GROUPS: [string, [string, string][]][] = [
  [later('Sections'), [['about', later('About')], ['courses', later('Courses')], ['spots', later('Favourite spots')], ['events', later('Events & drop-ins')], ['photos', later('Photos')], ['shop', later('At the shop')], ['team', later('The team')], ['trained', later('“Trained here” card')]]],
  [later('Header'), [['stats', later('Follower numbers')], ['follow', later('Follow button')]]],
  [later('Contact box'), [['map', later('Map picture')], ['address', later('Address')], ['phone', later('Phone')], ['email', later('Email')], ['hours', later('Opening hours')], ['languages', later('Languages')], ['website', later('Website button')], ['message', later('“Message the school” button')]]],
];

// who is on the team, their titles, who owns the school
function TeamEditor({ school, team, reload }: { school: School; team: Member[]; reload: () => void }) {
  useLang();
  const { user, isAdmin: siteAdmin } = useAuth();
  const [name, setName] = useState('');
  const [role, setRole] = useState('member');
  const [err, setErr] = useState('');
  const iAmOwner = !!team.find((m) => m.is_owner && m.user_id === user?.id) || !team.some((m) => m.is_owner) || siteAdmin;
  async function run(q: PromiseLike<{ error: { message: string } | null }>) {
    setErr('');
    const { error } = await q;
    if (error) setErr(error.message.includes('school_set_owner') || error.message.includes('is_owner') ? tr('Run database/update-all.sql in the Supabase SQL editor first.') : tr(error.message));
    else reload();
  }
  return (
    <div>
      <p style={{ fontSize: 12, color: '#5b6e7b' }}>{tr('The owner is shown first and receives “Message the school”. Titles appear under the names on the page.')}</p>
      {team.map((m) => (
        <div key={m.user_id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #e0e9ee', padding: '8px 0', color: '#12212c' }}>
          <Avatar name={m.username} path={m.avatar_url} size={32} />
          <b style={{ fontSize: 13, minWidth: 80 }}>{m.username}{m.is_owner ? ' 👑' : ''}</b>
          <input type="text" defaultValue={m.title ?? ''} maxLength={40} placeholder={tr('Title (Owner, Instructor…)')} style={{ flex: '1 1 9rem', border: '1px solid #cfdbe3', borderRadius: 8, padding: '4px 8px', fontSize: 13 }}
            onBlur={(e) => e.target.value !== (m.title ?? '') && run(supabase.rpc('school_set_title', { p_school: school.id, p_user: m.user_id, p_title: e.target.value }))} />
          {!m.is_owner && (
            <>
              <select value={m.role} style={{ border: '1px solid #cfdbe3', borderRadius: 8, padding: 4, fontSize: 12 }} onChange={(e) => run(supabase.rpc('school_add_member', { p_school: school.id, p_username: m.username, p_role: e.target.value }))}>
                <option value="admin">{tr('Admin')}</option><option value="member">{tr('Member')}</option>
              </select>
              {iAmOwner && <button type="button" className="sp-btn line" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => confirm(tr('Make {username} the owner of {name}?', { username: m.username, name: school.name })) && run(supabase.rpc('school_set_owner', { p_school: school.id, p_user: m.user_id }))}>{tr('Make owner')}</button>}
              <button type="button" className="sp-btn line" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => confirm(tr('Remove {username}?', { username: m.username })) && run(supabase.rpc('school_remove_member', { p_school: school.id, p_user: m.user_id }))}>{tr('Remove')}</button>
            </>
          )}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('Add person by username')} style={{ flex: '1 1 10rem', border: '1px solid #cfdbe3', borderRadius: 8, padding: '6px 9px', fontSize: 13, color: '#12212c' }} />
        <select value={role} onChange={(e) => setRole(e.target.value)} style={{ border: '1px solid #cfdbe3', borderRadius: 8, padding: 4, fontSize: 12 }}><option value="member">{tr('Member')}</option><option value="admin">{tr('Admin')}</option></select>
        <button type="button" className="sp-btn dark" style={{ background: '#0a2234', padding: '6px 14px' }} disabled={!name.trim()} onClick={() => run(supabase.rpc('school_add_member', { p_school: school.id, p_username: name, p_role: role })).then(() => setName(''))}>{tr('Add')}</button>
      </div>
      {err && <p className="sp-err">{err}</p>}
    </div>
  );
}

function Branding({ school, design, setDesign, library, team, reload, onDone }: { school: School; design: Design; setDesign: (d: Design) => void; library: string[]; team: Member[]; reload: () => void; onDone: () => void }) {
  useLang();
  const [f, setF] = useState({
    tagline: school.tagline ?? '', badges: (school.badges ?? []).join(', '), services: (school.services ?? []).join(', '),
    year: school.founded_year ? String(school.founded_year) : '', description: school.description ?? '',
  });
  const [tab, setTab] = useState<'look' | 'images' | 'text' | 'show' | 'team'>('look');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const th = design.theme;
  const setTheme = (patch: Theme) => setDesign({ ...design, theme: { ...th, ...patch } });
  const setImg = (k: 'logo' | 'cover' | 'bg', v: string | null) => setDesign({ ...design, [k]: v });

  async function upload(k: 'logo' | 'cover' | 'bg', file: File | undefined) {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const { full } = await resizeImage(file);
      const path = `${school.id}/design-${k}-${crypto.randomUUID()}.${full.ext}`;
      const up = await supabase.storage.from(BUCKET).upload(path, full.blob, { contentType: full.ext === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw new Error(up.error.message);
      setImg(k, path);
    } catch (e) {
      setErr(e instanceof Error ? tr(e.message) : tr('Upload failed.'));
    } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true); setErr('');
    const year = f.year.trim() ? Number(f.year) : null;
    const { error } = await supabase.from('schools').update({
      tagline: f.tagline.trim() || null, badges: csv(f.badges, 6), services: csv(f.services, 14),
      founded_year: year && year >= 1900 && year <= 2100 ? year : null, accent: design.accent, description: f.description.trim() || null,
      logo_path: design.logo, cover_path: design.cover, bg_path: design.bg, theme: design.theme, show: design.show,
    }).eq('id', school.id);
    setBusy(false);
    if (error) setErr(error.message.includes('column') ? tr('Run database/22, 23 and 24 (school pages, theme, owner) in Supabase first.') : tr(error.message));
    else onDone();
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const picker = (k: 'logo' | 'cover' | 'bg', title: string, hint: string) => (
    <div className="mt-3">
      <label style={{ marginTop: 0, fontWeight: 700, color: '#12212c' }}>{title} <span style={{ fontWeight: 400 }}>– {hint}</span></label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload(k, e.target.files?.[0])} />
        {design[k] && <button type="button" className="sp-btn line" style={{ padding: '4px 10px' }} onClick={() => setImg(k, null)}>{tr('Remove')}</button>}
      </div>
      {library.length > 0 && (
        <div className="sp-lib">
          {library.slice(0, 18).map((p) => <button key={p} type="button" aria-pressed={design[k] === p} aria-label={tr('Use this picture')} style={{ backgroundImage: `url(${pub(p)})` }} onClick={() => setImg(k, p)} />)}
        </div>
      )}
    </div>
  );

  return (
    <div className="sp-edit mx-auto max-w-5xl">
      <h2 className="text-lg font-extrabold">{tr('Design this page')}</h2>
      <p style={{ fontSize: 12, color: '#5b6e7b' }}>{tr('Changes show live on the page below. Nothing is saved until you press Save.')}</p>
      <div className="sp-tabs">
        {([['look', tr('Colours & style')], ['images', tr('Pictures')], ['text', tr('Text')], ['show', tr('What to show')], ['team', tr('Team & owner')]] as const).map(([k, l]) => (
          <button key={k} className="sp-chip" aria-pressed={tab === k} onClick={() => setTab(k)} style={{ color: tab === k ? '#fff' : '#12212c', background: tab === k ? '#0a2234' : '#fff' }}>{l}</button>
        ))}
      </div>

      {tab === 'look' && (
        <div>
          <label>{tr('Start from a style')}</label>
          <div className="sp-presets">
            {PRESETS.map(([n, p]) => (
              <button key={n} type="button" className="sp-preset" onClick={() => setDesign({ ...design, theme: p })}>
                <i style={{ background: `linear-gradient(90deg, ${p.hero ?? '#0a2234'} 50%, ${p.bg ?? '#eef3f6'} 50%)` }} />{tr(n)}
              </button>
            ))}
          </div>
          <label>{tr('Quick accent')}</label>
          <div className="sp-swatches">
            {ACCENTS.map(([k, c]) => <button key={k} type="button" className="sp-sw" aria-pressed={design.accent === k && !th.acc} aria-label={k} style={{ background: c }} onClick={() => setDesign({ ...design, accent: k, theme: { ...th, acc: undefined } })} />)}
          </div>
          <div className="sp-grid2 mt-2">
            {COLOR_FIELDS.map(([k, label, def]) => (
              <label key={k}>{tr(label)}
                <input type="color" value={(th[k] as string | undefined) ?? def} onChange={(e) => setTheme({ [k]: e.target.value })} />
              </label>
            ))}
          </div>
          <div className="sp-grid2">
            <label>{tr('Font')}
              <select className="w-full" style={{ border: '1px solid #cfdbe3', borderRadius: 8, padding: 6 }} value={th.font ?? 'sans'} onChange={(e) => setTheme({ font: e.target.value })}>
                {Object.entries(FONTS).map(([k, [n]]) => <option key={k} value={k}>{tr(n)}</option>)}
              </select>
            </label>
            <label>{tr('Corner roundness ({radius}px)', { radius: th.radius ?? 18 })}<input type="range" min={0} max={36} value={th.radius ?? 18} onChange={(e) => setTheme({ radius: Number(e.target.value) })} /></label>
            <label>{tr('Header picture darkness ({veil}%)', { veil: th.veil ?? 55 })}<input type="range" min={0} max={100} value={th.veil ?? 55} onChange={(e) => setTheme({ veil: Number(e.target.value) })} /></label>
          </div>
          <button type="button" className="sp-btn line" style={{ marginTop: 10 }} onClick={() => setDesign({ ...design, theme: {} })}>{tr('Reset colours & style')}</button>
        </div>
      )}

      {tab === 'images' && (
        <div>
          {picker('logo', tr('Logo'), tr('square, shown in the header'))}
          {picker('cover', tr('Header picture'), tr('wide, behind the school name'))}
          {picker('bg', tr('Page background picture'), tr('optional, fills the area behind the cards'))}
          <p style={{ fontSize: 11, color: '#5b6e7b', marginTop: 8 }}>{tr('Tip: the small squares are pictures already uploaded to this school (see Photos below). Upload new ones with the button.')}</p>
        </div>
      )}

      {tab === 'text' && (
        <div>
          <label>{tr('Tagline')}<input type="text" maxLength={200} value={f.tagline} onChange={set('tagline')} placeholder={tr('Small groups, big reefs.')} /></label>
          <label>{tr('Badges, comma separated (max 6, first one is highlighted)')}<input type="text" value={f.badges} onChange={set('badges')} placeholder={tr('Founding Partner School, PADI 5 Star Dive Center')} /></label>
          <label>{tr('Founded (year)')}<input type="number" value={f.year} onChange={set('year')} placeholder="1992" /></label>
          <label>{tr('“At the shop” tags, comma separated')}<input type="text" value={f.services} onChange={set('services')} placeholder={tr('Gear store, Rentals, Charters, English, Deutsch')} /></label>
          <label>{tr('About text')}<textarea rows={4} value={f.description} onChange={set('description')} /></label>
        </div>
      )}

      {tab === 'show' && (
        <div>
          <p style={{ fontSize: 12, color: '#5b6e7b' }}>{tr('Tick what visitors should see on the page.')}</p>
          {SHOW_GROUPS.map(([group, items]) => (
            <div key={group} className="mt-2">
              <b style={{ fontSize: 12 }}>{tr(group)}</b>
              <div className="sp-grid2">
                {items.map(([k, l]) => (
                  <label key={k} style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#12212c', fontSize: 13 }}>
                    <input type="checkbox" checked={design.show[k] !== false} onChange={(e) => setDesign({ ...design, show: { ...design.show, [k]: e.target.checked } })} />{tr(l)}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'team' && <TeamEditor school={school} team={team} reload={reload} />}

      {err && <p className="sp-err">{err}</p>}
      <div className="mt-3 flex gap-2"><button className="sp-btn dark" style={{ background: '#0a2234' }} disabled={busy} onClick={save}>{busy ? tr('Working…') : tr('Save design')}</button><button className="sp-btn line" onClick={onDone}>{tr('Cancel')}</button></div>
    </div>
  );
}
