'use client';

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

type School = {
  id: string; name: string; description: string | null; lat: number; lng: number; website: string | null; phone: string | null; email: string | null;
  address?: string | null; hours?: string | null; languages?: string | null; activity?: string | null;
  tagline?: string | null; badges?: string[] | null; services?: string[] | null; founded_year?: number | null;
  accent?: string | null; logo_path?: string | null; cover_path?: string | null;
};
type Offer = { id: string; kind: 'course' | 'dropin'; title: string; description: string | null; price: number | null; currency: string; duration: string | null; schedule: string | null; dates: string[]; category?: string | null; level_label?: string | null };
type Member = { user_id: string; username: string; avatar_url: string | null; role: string; title?: string | null };
type SchoolPhoto = { id: string; spot_id: string | null; path: string };
type Stats = { followers: number; alumni: number; i_follow: boolean; i_trained: boolean };

const BUCKET = 'school-photos';
const pub = (p: string) => supabase.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
const CATS = [['all', 'All'], ['scuba', 'Scuba'], ['tec', 'Tec'], ['freediving', 'Freediving'], ['snorkel', 'Snorkel & more'], ['other', 'Other']] as const;
const ACCENTS = [['teal', '#3ed6d0'], ['ocean', '#5aaeff'], ['coral', '#ff8a73'], ['violet', '#b39dfa'], ['forest', '#5fe08b'], ['sun', '#fbc531']] as const;
const money = (n: number | null, cur: string) => {
  if (n === null) return 'Ask';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch { return `${n} ${cur}`; }
};
const todayStr = () => new Date().toISOString().slice(0, 10);
const csv = (s: string, max: number) => s.split(',').map((x) => x.trim()).filter(Boolean).slice(0, max);

export default function SchoolPage({ id }: { id: string }) {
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
  const lead = team.find((t) => t.role === 'admin');

  async function toggle(table: 'school_follows' | 'school_alumni', on: boolean) {
    if (!user) { setMsg('Please sign in first.'); return; }
    if (!isVerified) { setMsg('Please confirm your email first.'); return; }
    setMsg('');
    const q = on
      ? supabase.from(table).delete().eq('school_id', id).eq('user_id', user.id)
      : supabase.from(table).insert({ school_id: id, user_id: user.id });
    const { error } = await q;
    if (error) setMsg(error.message.includes('does not exist') ? 'Run database/22-school-pages.sql in Supabase first.' : error.message);
    else load();
  }

  if (state === 'loading') return <p className="p-6 text-sm text-gray-500">Loading…</p>;
  if (!school || state === 'missing') return <p className="p-6 text-sm text-gray-600">School not found. <Link href="/map" className="underline">Back to the map</Link></p>;

  const act = activityOf(school.activity);
  const book = () => document.getElementById('sp-courses')?.scrollIntoView({ behavior: 'smooth' });
  const join = (title: string, d: string) =>
    school.email ? `mailto:${school.email}?subject=${encodeURIComponent(`Join: ${title}${d ? ' – ' + d : ''}`)}` : school.website ?? '#';

  return (
    <div className="sp" data-accent={school.accent ?? 'teal'}>
      <section className="sp-hero">
        {school.cover_path && <div className="sp-hero-cover" style={{ backgroundImage: `url(${pub(school.cover_path)})` }} />}
        <div className="sp-hero-in">
          <div className="sp-logo">
            {school.logo_path ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={pub(school.logo_path)} alt="" /> : school.name.charAt(0).toUpperCase()}
          </div>
          <div className="sp-head">
            <div className="sp-badges">
              {(school.badges ?? []).map((b) => <span key={b} className="sp-badge">{b}</span>)}
              {school.founded_year ? <span className="sp-badge">Since {school.founded_year}</span> : null}
            </div>
            <h1 className="sp-name">{school.name}</h1>
            {school.tagline && <p className="sp-tag">{school.tagline}</p>}
            <div className="sp-stats"><span>{act.emoji} {act.provider}</span><span>{stats.followers} followers</span><span>{stats.alumni} trained here</span></div>
          </div>
          <div className="sp-cta">
            <button className="sp-btn acc" onClick={book}>Book a course</button>
            <button className="sp-btn" onClick={() => toggle('school_follows', stats.i_follow)}>{stats.i_follow ? '✓ Following' : '+ Follow'}</button>
            <Link className="sp-btn" href={`/map?school=${school.id}`}>View on map</Link>
          </div>
        </div>
      </section>

      <div className="sp-body">
        {msg && <p className="mx-auto mb-3 max-w-5xl rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">{msg}</p>}
        {isAdmin && edit && <Branding school={school} onDone={() => { setEdit(false); load(); }} />}

        <div className="sp-grid">
          <div>
            {school.description && <div className="sp-card"><h2>About</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{school.description}</p></div>}

            <div className="sp-card" id="sp-courses">
              <div className="sp-row"><h2>Courses</h2><span className="sp-sub">{courses.length} available</span></div>
              {courses.length > 1 && (
                <div className="sp-chips">
                  {CATS.filter(([k]) => k === 'all' || usedCats.has(k)).map(([k, l]) => (
                    <button key={k} className="sp-chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>
                  ))}
                </div>
              )}
              {shownCourses.length === 0 && <p className="sp-empty">{courses.length ? 'No courses in this group.' : 'No courses listed yet.'}</p>}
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
                      {o.schedule && <div>📅 {o.schedule}</div>}
                      <a className="sp-btn acc mt-2" style={{ marginTop: 8 }} href={join(o.title, '')}>Ask about this course</a>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {favSpots.length > 0 && (
              <div className="sp-card">
                <h2>Our favourite spots</h2>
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
                          <span>{[a.spot, s.max_depth_m ? `${s.max_depth_m} m` : null, s.level].filter(Boolean).join(' · ')}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="sp-card">
              <h2>Events &amp; drop-in dates</h2>
              {events.length === 0 && <p className="sp-empty">No upcoming dates. Follow the school to see new ones.</p>}
              {events.slice(0, 12).map(({ o, d }, i) => {
                const dt = d ? new Date(d + 'T12:00:00') : null;
                return (
                  <div key={o.id + d + i} className="sp-event">
                    <div className="sp-date">{dt ? <><span>{dt.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</span><b>{dt.getDate()}</b></> : <b>Any</b>}</div>
                    <div className="sp-event-t"><b>{o.title}</b><span>{[o.schedule, o.duration, o.price !== null ? money(o.price, o.currency) : null].filter(Boolean).join(' · ')}</span></div>
                    <a className="sp-btn line" href={join(o.title, d)}>Join</a>
                  </div>
                );
              })}
            </div>

            {photos.length > 0 && (
              <div className="sp-card">
                <h2>Photos</h2>
                <div className="sp-gallery">
                  {photos.map((p) => <a key={p.id} href={pub(p.path)} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={pub(p.path)} alt="" loading="lazy" /></a>)}
                </div>
              </div>
            )}
          </div>

          <aside>
            <div className="sp-card">
              <div className="sp-map"><span className="sp-pin" /></div>
              <ul className="sp-info">
                {school.address && <li>📍 <span>{school.address}</span></li>}
                {school.phone && <li>📞 <a href={`tel:${school.phone}`}>{school.phone}</a></li>}
                {school.email && <li>✉️ <a href={`mailto:${school.email}`}>{school.email}</a></li>}
                {school.hours && <li>🕒 <span className="whitespace-pre-line">{school.hours}</span></li>}
                {school.languages && <li>🗣 <span>{school.languages}</span></li>}
              </ul>
              <Link className="sp-btn dark" style={{ marginTop: 12, display: 'flex' }} href={`/map?school=${school.id}`}>Open on the map</Link>
              {school.website && <a className="sp-btn line" style={{ marginTop: 8, display: 'flex' }} href={school.website} target="_blank" rel="noreferrer">Visit website</a>}
            </div>

            {(school.services ?? []).length > 0 && (
              <div className="sp-card"><h2>At the shop</h2><div className="sp-tags">{(school.services ?? []).map((s) => <span key={s} className="sp-tag-pill">{s}</span>)}</div></div>
            )}

            {team.length > 0 && (
              <div className="sp-card">
                <h2>The team</h2>
                <div className="sp-team">
                  {team.map((m) => (
                    <Link key={m.user_id} href={`/u/${m.username}`} className="sp-person">
                      <Avatar name={m.username} path={m.avatar_url} size={40} />
                      <span><b>{m.username}</b><span>{m.title || (m.role === 'admin' ? 'School admin' : 'Team')}</span></span>
                    </Link>
                  ))}
                </div>
                {lead && <Link className="sp-btn dark" style={{ marginTop: 12, display: 'flex' }} href={`/chat?with=${lead.username}`}>Message the school</Link>}
              </div>
            )}

            <div className="sp-card sp-trained">
              <h2>Trained at {school.name}?</h2>
              <p>Add it to your profile so other divers see where you learned.</p>
              <button className="sp-btn acc" style={{ width: '100%' }} onClick={() => toggle('school_alumni', stats.i_trained)}>{stats.i_trained ? '✓ On my profile' : 'Add to my profile'}</button>
            </div>
          </aside>
        </div>

        {isAdmin && (
          <div className="mx-auto mt-4 max-w-5xl">
            <div className="sp-card" style={{ background: '#fff' }}>
              <div className="sp-row"><h2>Manage this page</h2><button className="sp-btn dark" onClick={() => setEdit((v) => !v)}>{edit ? 'Close look editor' : '🎨 Edit look & text'}</button></div>
              <p className="sp-sub">Courses, drop-ins, favourite spots, photos and team are managed below.</p>
              <div className="mt-3 text-gray-900"><SchoolPro schoolId={id} spots={spots} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- look & text editor (school admins) ----------
function Branding({ school, onDone }: { school: School; onDone: () => void }) {
  const [f, setF] = useState({
    tagline: school.tagline ?? '', badges: (school.badges ?? []).join(', '), services: (school.services ?? []).join(', '),
    year: school.founded_year ? String(school.founded_year) : '', accent: school.accent ?? 'teal', description: school.description ?? '',
  });
  const [logo, setLogo] = useState(school.logo_path ?? null);
  const [cover, setCover] = useState(school.cover_path ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pick(kind: 'logo' | 'cover', file: File | undefined) {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const { full } = await resizeImage(file);
      const path = `${school.id}/brand-${kind}-${crypto.randomUUID()}.${full.ext}`;
      const up = await supabase.storage.from(BUCKET).upload(path, full.blob, { contentType: full.ext === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw new Error(up.error.message);
      const old = kind === 'logo' ? logo : cover;
      (kind === 'logo' ? setLogo : setCover)(path);
      if (old) await supabase.storage.from(BUCKET).remove([old]);
      const { error } = await supabase.from('schools').update({ [kind === 'logo' ? 'logo_path' : 'cover_path']: path }).eq('id', school.id);
      if (error) throw new Error(error.message);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Upload failed.');
    } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true); setErr('');
    const year = f.year.trim() ? Number(f.year) : null;
    const { error } = await supabase.from('schools').update({
      tagline: f.tagline.trim() || null, badges: csv(f.badges, 6), services: csv(f.services, 14),
      founded_year: year && year >= 1900 && year <= 2100 ? year : null, accent: f.accent, description: f.description.trim() || null,
    }).eq('id', school.id);
    setBusy(false);
    if (error) setErr(error.message.includes('column') ? 'Run database/22-school-pages.sql in Supabase first.' : error.message);
    else onDone();
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div className="sp-edit mx-auto max-w-5xl">
      <h2 className="text-lg font-extrabold">Edit look &amp; text</h2>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <label>Logo (square)<input type="file" accept="image/*" disabled={busy} onChange={(e) => pick('logo', e.target.files?.[0])} /></label>
        <label>Cover picture (wide, shown dark behind the title)<input type="file" accept="image/*" disabled={busy} onChange={(e) => pick('cover', e.target.files?.[0])} /></label>
      </div>
      <label>Tagline<input type="text" maxLength={200} value={f.tagline} onChange={set('tagline')} placeholder="Small groups, big reefs. Learn to dive the Pacific way." /></label>
      <label>Badges, comma separated (max 6, first one is highlighted)<input type="text" value={f.badges} onChange={set('badges')} placeholder="Founding Partner School, PADI 5 Star Dive Center" /></label>
      <label>Founded (year)<input type="number" value={f.year} onChange={set('year')} placeholder="1992" /></label>
      <label>“At the shop” tags, comma separated<input type="text" value={f.services} onChange={set('services')} placeholder="Gear store, Rentals, Repair centre, Charters, English, Deutsch" /></label>
      <label>About text<textarea rows={4} value={f.description} onChange={set('description')} /></label>
      <label>Accent colour</label>
      <div className="sp-swatches">{ACCENTS.map(([k, c]) => <button key={k} type="button" className="sp-sw" aria-pressed={f.accent === k} aria-label={k} style={{ background: c }} onClick={() => setF((x) => ({ ...x, accent: k }))} />)}</div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <div className="mt-3 flex gap-2"><button className="sp-btn dark" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button><button className="sp-btn line" onClick={onDone}>Cancel</button></div>
    </div>
  );
}
