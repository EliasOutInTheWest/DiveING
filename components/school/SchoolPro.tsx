'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { resizeImage } from '@/lib/image';
import { mediaThumbUrl } from '@/lib/photos';
import type { Spot } from '@/lib/types';

// The big school page: info, courses, drop-ins, favourite spots, photos and team.
type Offer = { id: string; kind: 'course' | 'dropin'; title: string; description: string | null; price: number | null; currency: string; duration: string | null; schedule: string | null; dates: string[] };
type Extra = { address: string | null; hours: string | null; languages: string | null };
type SchoolSpot = { spot_id: string; note: string | null };
type Photo = { id: string; user_id: string; spot_id: string | null; path: string; caption: string | null };
type Member = { user_id: string; username: string; role: 'admin' | 'member' };
type Tab = 'info' | 'course' | 'dropin' | 'spots' | 'photos' | 'team';

const BUCKET = 'school-photos';
const url = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'CHF', 'MXN', 'THB', 'IDR'];
const money = (n: number | null, cur: string) => {
  if (n === null) return 'Ask for price';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  } catch {
    return `${n} ${cur}`;
  }
};
const today = () => new Date().toISOString().slice(0, 10);
const niceDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const inputCls = 'w-full rounded border border-gray-300 px-2.5 py-1.5 text-sm';

export default function SchoolPro({ schoolId, spots, onSelectSpot }: { schoolId: string; spots: Spot[]; onSelectSpot?: (id: string) => void }) {
  const { user, isVerified } = useAuth();
  const [tab, setTab] = useState<Tab>('info');
  const [role, setRole] = useState<string | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [extra, setExtra] = useState<Extra>({ address: null, hours: null, languages: null });
  const [sSpots, setSSpots] = useState<SchoolSpot[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [team, setTeam] = useState<Member[]>([]);
  const [spotMedia, setSpotMedia] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState('');

  const isAdmin = role === 'admin';
  const canPost = isVerified && (role === 'admin' || role === 'member');

  const load = useCallback(async () => {
    const [r, o, e, s, p, t] = await Promise.all([
      user ? supabase.rpc('school_my_role', { p_school: schoolId }) : Promise.resolve({ data: null }),
      supabase.from('school_offers').select('id,kind,title,description,price,currency,duration,schedule,dates').eq('school_id', schoolId).order('created_at'),
      supabase.from('schools').select('address,hours,languages').eq('id', schoolId).maybeSingle(),
      supabase.from('school_spots').select('spot_id,note').eq('school_id', schoolId),
      supabase.from('school_photos').select('id,user_id,spot_id,path,caption').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(300),
      supabase.rpc('school_team', { p_school: schoolId }),
    ]);
    setRole((r.data as string | null) ?? null);
    setOffers((o.data ?? []) as Offer[]);
    if (e.data) setExtra(e.data as Extra);
    const ss = (s.data ?? []) as SchoolSpot[];
    setSSpots(ss);
    setPhotos((p.data ?? []) as Photo[]);
    setTeam((t.data ?? []) as Member[]);
    // photos other divers posted at the favourite spots
    if (ss.length) {
      const { data: m } = await supabase.from('media').select('spot_id,type,storage_path').in('spot_id', ss.map((x) => x.spot_id)).eq('type', 'image').order('created_at', { ascending: false }).limit(60);
      const by: Record<string, string[]> = {};
      for (const row of (m ?? []) as { spot_id: string; type: string; storage_path: string }[]) {
        const u = mediaThumbUrl(row as never);
        if (u && (by[row.spot_id] ??= []).length < 4) by[row.spot_id].push(u);
      }
      setSpotMedia(by);
    }
  }, [schoolId, user]);
  useEffect(() => {
    load();
  }, [load]);

  const spotName = (id: string) => spots.find((s) => s.id === id)?.name ?? 'Dive spot';
  const fail = (e: { message: string } | null) => {
    setErr(e?.message ?? '');
    return !!e;
  };

  // ----- info -----
  const [form, setForm] = useState<Extra>(extra);
  useEffect(() => setForm(extra), [extra]);
  async function saveInfo() {
    const { error } = await supabase.from('schools').update({ address: form.address?.trim() || null, hours: form.hours?.trim() || null, languages: form.languages?.trim() || null }).eq('id', schoolId);
    if (!fail(error)) load();
  }

  // ----- offers -----
  const [of, setOf] = useState({ title: '', price: '', currency: 'USD', duration: '', schedule: '', description: '', date: '', dates: [] as string[], category: 'scuba', level: '' });
  async function addOffer(kind: 'course' | 'dropin') {
    const price = of.price.trim() === '' ? null : Number(of.price);
    if (price !== null && !(price >= 0)) return setErr('Please enter a valid price.');
    const { error } = await supabase.from('school_offers').insert({
      school_id: schoolId, kind, title: of.title.trim(), ...(kind === 'course' ? { category: of.category, level_label: of.level.trim() || null } : {}), price, currency: of.currency, duration: of.duration.trim() || null,
      schedule: of.schedule.trim() || null, description: of.description.trim() || null, dates: of.dates,
    });
    if (!fail(error)) {
      setOf({ ...of, title: '', price: '', duration: '', schedule: '', description: '', date: '', dates: [] });
      load();
    }
  }
  async function delOffer(id: string) {
    if (!confirm('Delete this entry?')) return;
    const { error } = await supabase.from('school_offers').delete().eq('id', id);
    if (!fail(error)) load();
  }

  // ----- favourite spots -----
  const [pickSpot, setPickSpot] = useState('');
  const [spotNote, setSpotNote] = useState('');
  const sortedSpots = useMemo(() => [...spots].sort((a, b) => a.name.localeCompare(b.name)), [spots]);
  async function addSpot() {
    if (!pickSpot) return;
    const { error } = await supabase.from('school_spots').upsert({ school_id: schoolId, spot_id: pickSpot, note: spotNote.trim() || null });
    if (!fail(error)) {
      setPickSpot(''); setSpotNote(''); load();
    }
  }
  async function delSpot(id: string) {
    const { error } = await supabase.from('school_spots').delete().eq('school_id', schoolId).eq('spot_id', id);
    if (!fail(error)) load();
  }

  // ----- photos -----
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [photoSpot, setPhotoSpot] = useState('');
  const [busy, setBusy] = useState(false);
  async function addPhoto() {
    if (!file || !user) return;
    setBusy(true);
    setErr('');
    try {
      const { full } = await resizeImage(file);
      const path = `${schoolId}/${crypto.randomUUID()}.${full.ext}`;
      const up = await supabase.storage.from(BUCKET).upload(path, full.blob, { contentType: full.ext === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw new Error(up.error.message);
      const { error } = await supabase.from('school_photos').insert({ school_id: schoolId, spot_id: photoSpot || null, path, caption: caption.trim() || null });
      if (error) {
        await supabase.storage.from(BUCKET).remove([path]);
        throw new Error(error.message);
      }
      setFile(null); setCaption(''); setPhotoSpot('');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }
  async function delPhoto(p: Photo) {
    if (!confirm('Delete this picture?')) return;
    await supabase.storage.from(BUCKET).remove([p.path]);
    const { error } = await supabase.from('school_photos').delete().eq('id', p.id);
    if (!fail(error)) load();
  }

  // ----- team -----
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'admin'>('member');
  async function addMember() {
    const { error } = await supabase.rpc('school_add_member', { p_school: schoolId, p_username: newName, p_role: newRole });
    if (!fail(error)) {
      setNewName(''); load();
    }
  }
  async function removeMember(uid: string) {
    if (!confirm('Remove this person from the team?')) return;
    const { error } = await supabase.rpc('school_remove_member', { p_school: schoolId, p_user: uid });
    if (!fail(error)) load();
  }

  const TABS: [Tab, string][] = [['info', 'ℹ Info'], ['course', '🎓 Courses'], ['dropin', '📅 Drop-ins'], ['spots', '📍 Spots'], ['photos', '📷 Photos'], ['team', '👥 Team']];
  const list = (kind: 'course' | 'dropin') => offers.filter((o) => o.kind === kind);

  const offerList = (kind: 'course' | 'dropin') => (
    <div>
      {list(kind).length === 0 && <p className="py-3 text-sm text-gray-500">{kind === 'course' ? 'No courses listed yet.' : 'No drop-in dates listed yet.'}</p>}
      <ul className="space-y-2">
        {list(kind).map((o) => {
          const next = o.dates.filter((d) => d >= today()).sort();
          return (
            <li key={o.id} className="rounded-xl bg-gray-100 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-gray-900">{o.title}</div>
                <div className="shrink-0 rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-bold text-white">{money(o.price, o.currency)}</div>
              </div>
              <div className="mt-0.5 text-xs text-gray-500">{[o.duration, o.schedule].filter(Boolean).join(' · ')}</div>
              {o.description && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{o.description}</p>}
              {next.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {next.slice(0, 8).map((d) => <span key={d} className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold text-gray-800">{niceDate(d)}</span>)}
                </div>
              )}
              {isAdmin && <button onClick={() => delOffer(o.id)} className="mt-2 text-xs text-red-600 hover:underline">Delete</button>}
            </li>
          );
        })}
      </ul>
      {isAdmin && (
        <div className="mt-3 space-y-2 rounded-xl border border-dashed border-gray-300 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add {kind === 'course' ? 'a course' : 'a drop-in'}</div>
          <input className={inputCls} placeholder={kind === 'course' ? 'e.g. Open Water Diver' : 'e.g. Saturday shore dive'} maxLength={100} value={of.title} onChange={(e) => setOf({ ...of, title: e.target.value })} />
          <div className="flex gap-2">
            <input className={inputCls} type="number" min={0} step="0.01" placeholder="Price" value={of.price} onChange={(e) => setOf({ ...of, price: e.target.value })} />
            <select className="rounded border border-gray-300 px-2 text-sm" value={of.currency} onChange={(e) => setOf({ ...of, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          {kind === 'course' && (
            <div className="flex gap-2">
              <select className="rounded border border-gray-300 px-2 text-sm" value={of.category} onChange={(e) => setOf({ ...of, category: e.target.value })}>
                <option value="scuba">Scuba</option><option value="tec">Tec</option><option value="freediving">Freediving</option><option value="snorkel">Snorkel &amp; more</option><option value="other">Other</option>
              </select>
              <input className={inputCls} placeholder="Level tag (e.g. Beginner)" maxLength={30} value={of.level} onChange={(e) => setOf({ ...of, level: e.target.value })} />
            </div>
          )}
          <div className="flex gap-2">
            <input className={inputCls} placeholder="Duration (e.g. 3 days)" maxLength={60} value={of.duration} onChange={(e) => setOf({ ...of, duration: e.target.value })} />
            <input className={inputCls} placeholder="Schedule (e.g. every Sat 9:00)" maxLength={200} value={of.schedule} onChange={(e) => setOf({ ...of, schedule: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <input className={inputCls} type="date" min={today()} value={of.date} onChange={(e) => setOf({ ...of, date: e.target.value })} />
            <button type="button" onClick={() => of.date && setOf({ ...of, dates: [...new Set([...of.dates, of.date])].sort(), date: '' })} className="shrink-0 rounded border border-gray-300 px-3 text-sm">+ date</button>
          </div>
          {of.dates.length > 0 && (
            <div className="flex flex-wrap gap-1">{of.dates.map((d) => <button key={d} onClick={() => setOf({ ...of, dates: of.dates.filter((x) => x !== d) })} className="rounded-full bg-gray-200 px-2 py-0.5 text-[11px]">{niceDate(d)} ✕</button>)}</div>
          )}
          <textarea className={inputCls} rows={2} maxLength={1000} placeholder="Details (what is included, requirements…)" value={of.description} onChange={(e) => setOf({ ...of, description: e.target.value })} />
          <button disabled={!of.title.trim()} onClick={() => addOffer(kind)} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Add</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="rounded-2xl border border-gray-200 p-3">
      <div role="tablist" className="-mx-1 mb-3 flex gap-1 overflow-x-auto px-1 pb-1">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setErr(''); }} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${tab === k ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>{label}</button>
        ))}
      </div>
      {err && <p role="alert" className="mb-2 rounded bg-red-500/10 px-2 py-1 text-xs text-red-600">{err}</p>}

      {tab === 'info' && (
        <div className="space-y-2 text-sm">
          {isAdmin ? (
            <>
              <label className="block text-xs text-gray-500">Address<input className={inputCls} maxLength={200} value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
              <label className="block text-xs text-gray-500">Opening hours<textarea className={inputCls} rows={2} maxLength={300} value={form.hours ?? ''} onChange={(e) => setForm({ ...form, hours: e.target.value })} placeholder="Mon–Fri 9–17, Sat 8–14" /></label>
              <label className="block text-xs text-gray-500">Languages<input className={inputCls} maxLength={120} value={form.languages ?? ''} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="English, German, French" /></label>
              <button onClick={saveInfo} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white">Save</button>
              <p className="text-[11px] text-gray-500">Name, description, website, phone and email are changed with “Edit details”.</p>
            </>
          ) : (
            <>
              {extra.address && <div>📍 {extra.address}</div>}
              {extra.hours && <div className="whitespace-pre-wrap">🕒 {extra.hours}</div>}
              {extra.languages && <div>🗣 {extra.languages}</div>}
              {!extra.address && !extra.hours && !extra.languages && <p className="text-gray-500">The school has not added more info yet.</p>}
            </>
          )}
        </div>
      )}

      {tab === 'course' && offerList('course')}
      {tab === 'dropin' && offerList('dropin')}

      {tab === 'spots' && (
        <div>
          {sSpots.length === 0 && <p className="py-3 text-sm text-gray-500">No favourite spots yet.</p>}
          <ul className="space-y-3">
            {sSpots.map((s) => {
              const mine = photos.filter((p) => p.spot_id === s.spot_id).map((p) => url(p.path));
              const pics = [...mine, ...(spotMedia[s.spot_id] ?? [])].slice(0, 6);
              return (
                <li key={s.spot_id} className="rounded-xl bg-gray-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <button onClick={() => onSelectSpot?.(s.spot_id)} className="text-left text-sm font-semibold text-sky-700 hover:underline">{spotName(s.spot_id)}</button>
                    {isAdmin && <button onClick={() => delSpot(s.spot_id)} className="text-xs text-red-600 hover:underline">Remove</button>}
                  </div>
                  {s.note && <p className="mt-0.5 text-xs text-gray-600">{s.note}</p>}
                  {pics.length > 0 && (
                    <div className="mt-2 grid grid-cols-3 gap-1">
                      {pics.map((u, i) => <a key={i} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="" loading="lazy" className="aspect-square w-full rounded object-cover" /></a>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {isAdmin && (
            <div className="mt-3 space-y-2 rounded-xl border border-dashed border-gray-300 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add a favourite spot</div>
              <select className={inputCls} value={pickSpot} onChange={(e) => setPickSpot(e.target.value)}>
                <option value="">Choose a spot…</option>
                {sortedSpots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input className={inputCls} maxLength={300} placeholder="Why do you like it? (optional)" value={spotNote} onChange={(e) => setSpotNote(e.target.value)} />
              <button disabled={!pickSpot} onClick={addSpot} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Add</button>
              <p className="text-[11px] text-gray-500">Pictures: add them in the Photos tab and choose the spot.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'photos' && (
        <div>
          {canPost && (
            <div className="mb-3 space-y-2 rounded-xl bg-gray-100 p-3">
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full text-xs" />
              <input className={inputCls} placeholder="Caption (optional)" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
              {sSpots.length > 0 && (
                <select className={inputCls} value={photoSpot} onChange={(e) => setPhotoSpot(e.target.value)}>
                  <option value="">Not tied to a spot</option>
                  {sSpots.map((s) => <option key={s.spot_id} value={s.spot_id}>{spotName(s.spot_id)}</option>)}
                </select>
              )}
              <button disabled={!file || busy} onClick={addPhoto} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Uploading…' : 'Add picture'}</button>
            </div>
          )}
          {photos.length === 0 ? <p className="py-3 text-sm text-gray-500">No pictures yet.</p> : (
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map((p) => (
                <figure key={p.id} className="relative">
                  <a href={url(p.path)} target="_blank" rel="noopener noreferrer"><img src={url(p.path)} alt={p.caption ?? ''} loading="lazy" className="aspect-square w-full rounded-lg object-cover" /></a>
                  {(isAdmin || p.user_id === user?.id) && <button onClick={() => delPhoto(p)} aria-label="Delete picture" className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white">✕</button>}
                  {p.spot_id && <figcaption className="mt-0.5 truncate text-[10px] text-gray-500">📍 {spotName(p.spot_id)}</figcaption>}
                </figure>
              ))}
            </div>
          )}
          {!canPost && <p className="mt-2 text-[11px] text-gray-500">Only the team of this school can add pictures.</p>}
        </div>
      )}

      {tab === 'team' && (
        <div>
          {team.length === 0 && <p className="py-3 text-sm text-gray-500">No team members yet.</p>}
          <ul className="space-y-1.5">
            {team.map((m) => (
              <li key={m.user_id} className="flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm">
                <a href={`/u/${m.username}`} className="font-semibold text-sky-700 hover:underline">@{m.username}</a>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-600">{m.role === 'admin' ? 'Admin' : 'Member'}</span>
                {(isAdmin || m.user_id === user?.id) && <button onClick={() => removeMember(m.user_id)} className="ml-auto text-xs text-red-600 hover:underline">{m.user_id === user?.id ? 'Leave' : 'Remove'}</button>}
              </li>
            ))}
          </ul>
          {isAdmin && (
            <div className="mt-3 space-y-2 rounded-xl border border-dashed border-gray-300 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add a person</div>
              <input className={inputCls} placeholder="Their DiveING username" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <select className={inputCls} value={newRole} onChange={(e) => setNewRole(e.target.value as 'member' | 'admin')}>
                <option value="member">Member: can add pictures</option>
                <option value="admin">Admin: can also edit the page, prices and team</option>
              </select>
              <button disabled={!newName.trim()} onClick={addMember} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Add to team</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
