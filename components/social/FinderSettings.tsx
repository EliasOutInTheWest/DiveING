'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

const input = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';

// Chat + diver finder choices. Everything is off / private until the person switches it on.
export default function FinderSettings() {
  useLang();
  const { user } = useAuth();
  const [inFinder, setInFinder] = useState(false);
  const [allowDms, setAllowDms] = useState(true);
  const [birthYear, setBirthYear] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('in_finder,allow_dms,birth_year,looking_for').eq('id', user.id).maybeSingle().then(({ data, error }) => {
      if (error) {
        console.error('finder settings error (database/update-all.sql adds what is missing):', error.message);
        return setMsg(tr('This is not available right now.'));
      }
      const r = data as { in_finder: boolean; allow_dms: boolean; birth_year: number | null; looking_for: string | null } | null;
      if (r) {
        setInFinder(r.in_finder);
        setAllowDms(r.allow_dms);
        setBirthYear(r.birth_year ? String(r.birth_year) : '');
        setLookingFor(r.looking_for ?? '');
        setReady(true);
      }
    });
  }, [user]);

  async function save() {
    if (!user) return;
    const y = birthYear.trim() === '' ? null : Number(birthYear);
    if (y !== null && !(Number.isInteger(y) && y >= 1900 && y <= new Date().getFullYear() - 18)) return setMsg(tr('Please enter a valid birth year (you must be 18 or older).'));
    setMsg(tr('Saving…'));
    const { error } = await supabase.from('profiles').update({ in_finder: inFinder, allow_dms: allowDms, birth_year: y, looking_for: lookingFor.trim() || null }).eq('id', user.id);
    setMsg(error ? tr(error.message) : tr('Saved ✓'));
  }

  if (!user || (!ready && !msg)) return null;
  return (
    <section className="mt-8 rounded-2xl border border-gray-200 p-4">
      <h2 className="text-lg font-semibold text-gray-900">{tr('Chat and diver finder')}</h2>
      <p className="mb-3 text-xs text-gray-500">{tr('The finder is for adults and is off until you switch it on. Your birth year is never shown, only your age in the finder.')}</p>
      {ready && (
        <div className="space-y-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={inFinder} onChange={(e) => setInFinder(e.target.checked)} /> {tr('Show me in the diver finder')}</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={allowDms} onChange={(e) => setAllowDms(e.target.checked)} /> {tr('Let people send me messages')}</label>
          <label className="block text-xs text-gray-500">{tr('Birth year (optional, for the age filter)')}<input className={input} inputMode="numeric" maxLength={4} value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 1998" /></label>
          <label className="block text-xs text-gray-500">{tr('What are you looking for? (optional)')}<input className={input} maxLength={120} value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} placeholder={tr('e.g. Dive buddy for weekends')} /></label>
          <button onClick={save} className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white">{tr('Save')}</button>
        </div>
      )}
      {msg && <p className="mt-2 text-xs text-gray-600">{msg}</p>}
    </section>
  );
}
