'use client';

import Glyph from '@/components/Glyph';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/social/Avatar';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { CERT_LEVELS, certLabel } from '@/lib/certs';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Diver = {
  id: string; username: string; display_name: string | null; avatar_url: string | null; bio: string | null; location: string | null;
  cert_level: string | null; dive_count: number | null; age: number | null; activities: string[] | null; looking_for: string | null; allow_dms: boolean; score: number;
};
const input = 'w-full rounded border border-gray-300 px-2.5 py-1.5 text-sm';
const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? null : Number(v));

export default function DiverFinder() {
  useLang();
  const { user, isVerified } = useAuth();
  const [f, setF] = useState({ area: '', minDives: '', maxDives: '', minAge: '', maxAge: '', level: '', activity: '', sort: 'recommended' });
  const [rows, setRows] = useState<Diver[] | null>(null);
  const [err, setErr] = useState('');

  const search = useCallback(async () => {
    setErr('');
    const { data, error } = await supabase.rpc('find_divers', {
      p_min_dives: num(f.minDives), p_max_dives: num(f.maxDives), p_area: f.area.trim() || null,
      p_min_age: num(f.minAge), p_max_age: num(f.maxAge), p_level: f.level || null, p_activity: f.activity || null, p_sort: f.sort, p_limit: 30, p_offset: 0,
    });
    if (error) return setErr(tr(error.message));
    setRows((data ?? []) as Diver[]);
  }, [f]);
  useEffect(() => {
    if (user && isVerified) search();
    // first load only; later searches use the button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isVerified]);

  if (!user || !isVerified) return <p className="py-8 text-center text-sm text-gray-500">{tr('Log in with a confirmed email to find divers.')}</p>;

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-3">
        <label className="col-span-2 text-xs text-gray-500">{tr('Area')}<input className={input} placeholder={tr('e.g. Victoria, BC')} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} /></label>
        <label className="text-xs text-gray-500">{tr('Dives from')}<input className={input} type="number" min={0} value={f.minDives} onChange={(e) => setF({ ...f, minDives: e.target.value })} /></label>
        <label className="text-xs text-gray-500">{tr('Dives up to')}<input className={input} type="number" min={0} value={f.maxDives} onChange={(e) => setF({ ...f, maxDives: e.target.value })} /></label>
        <label className="text-xs text-gray-500">{tr('Age from')}<input className={input} type="number" min={18} value={f.minAge} onChange={(e) => setF({ ...f, minAge: e.target.value })} /></label>
        <label className="text-xs text-gray-500">{tr('Age up to')}<input className={input} type="number" min={18} value={f.maxAge} onChange={(e) => setF({ ...f, maxAge: e.target.value })} /></label>
        <label className="text-xs text-gray-500">{tr('Level')}
          <select className={input} value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
            <option value="">{tr('Any')}</option>
            {CERT_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">{tr('Adventure')}
          <select className={input} value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })}>
            <option value="">{tr('Any')}</option>
            {ACTIVITIES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <label className="col-span-2 text-xs text-gray-500">{tr('Sort by')}
          <select className={input} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}>
            <option value="recommended">{tr('Recommended (same area and adventures)')}</option>
            <option value="dives">{tr('Most dives')}</option>
            <option value="name">{tr('Name')}</option>
          </select>
        </label>
        <button onClick={search} className="col-span-2 rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white">{tr('Search')}</button>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">{tr('You only see people who switched on “Show me in the diver finder” in their settings. Dives, level and age appear only if they share them.')}</p>
      {err && <p role="alert" className="mt-2 text-xs text-red-600">{err}</p>}

      {rows === null ? null : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">{tr('Nobody found. Try fewer filters.')}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((d) => (
            <li key={d.id} className="flex items-start gap-3 rounded-2xl border border-gray-200 p-3">
              <Link href={`/u/${d.username}`}><Avatar name={d.username} path={d.avatar_url} size={48} /></Link>
              <div className="min-w-0 flex-1">
                <Link href={`/u/${d.username}`} className="font-semibold text-gray-900 hover:underline">{d.display_name || `@${d.username}`}</Link>
                <div className="text-xs text-gray-500">
                  {[d.location, d.cert_level ? certLabel(d.cert_level) : null, d.dive_count != null ? tr('{divecount} dives', { divecount: d.dive_count }) : null, d.age != null ? `${d.age} y` : null].filter(Boolean).join(' · ')}
                </div>
                {d.activities && d.activities.length > 0 && <div className="mt-0.5 text-sm"><span className="flex flex-wrap gap-1.5" title={d.activities.map((a) => activityOf(a).label).join(', ')}>{d.activities.map((a) => <Glyph key={a} name={a} size={17} />)}</span></div>}
                {d.looking_for && <div className="mt-1 text-xs text-gray-700">🔎 {d.looking_for}</div>}
              </div>
              {d.allow_dms && <Link href={`/chat?with=${d.username}`} className="shrink-0 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white">{tr('Message')}</Link>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
