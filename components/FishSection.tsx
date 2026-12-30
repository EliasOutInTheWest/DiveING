'use client';

import Glyph from '@/components/Glyph';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { later, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Row = { species: string; species_name: string; seen_by: number; i_saw: boolean };

const COMMON = [
  later('Lingcod'), later('Wolf eel'), later('Giant Pacific octopus'), later('Rockfish'), later('Cabezon'), later('Sunflower sea star'), later('Lingcod'), later('Kelp greenling'),
  later('Harbour seal'), later('Steller sea lion'), later('Dungeness crab'), later('Red rock crab'), later('Plumose anemone'), later('Nudibranch'), later('Giant plumose anemone'),
  later('Spiny dogfish'), later('Pacific spiny lumpsucker'), later('Clownfish'), later('Moray eel'), later('Parrotfish'), later('Sea turtle'), later('Reef shark'), later('Manta ray'), later('Lionfish'),
  later('Angelfish'), later('Barracuda'), later('Grouper'), later('Seahorse'), later('Cuttlefish'), later('Stingray'),
];

export default function FishSection({ spotId }: { spotId: string }) {
  useLang();
  const { isVerified } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('spot_fish', { p_spot: spotId });
    setRows((data ?? []) as Row[]);
  }, [spotId]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  async function add(name: string) {
    const typed = name.trim();
    // chosen from the list in another language: saved in English, so that everybody means the same animal
    const n = COMMON.find((c) => tr(c).toLowerCase() === typed.toLowerCase()) ?? typed;
    if (n.length < 2) return;
    setErr('');
    const { error } = await supabase.from('fish_sightings').insert({ spot_id: spotId, species: n.toLowerCase(), species_name: n });
    if (error && !/duplicate/i.test(error.message)) return setErr(tr(error.message));
    setText('');
    load();
  }
  async function remove(species: string) {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from('fish_sightings').delete().eq('spot_id', spotId).eq('species', species).eq('user_id', data.user.id);
    load();
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-700">
        <Glyph name="fish" size={17} /> {tr('Seen here')}
      </div>
      {rows === null ? (
        <p className="mt-1 text-sm text-gray-500">{tr('Loading…')}</p>
      ) : rows.length === 0 ? (
        <p className="mt-1 text-sm text-gray-500">{isVerified ? tr('No sightings yet. Add what you saw!') : tr('No sightings yet. Log in to add what you saw.')}</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {rows.map((r) => (
            <button
              key={r.species}
              onClick={() => (isVerified ? (r.i_saw ? remove(r.species) : add(r.species_name)) : undefined)}
              title={isVerified ? (r.i_saw ? tr('Tap to remove your sighting') : tr('Tap if you saw it too')) : undefined}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.i_saw ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800'}`}
            >
              {tr(r.species_name)} · {r.seen_by}
            </button>
          ))}
        </div>
      )}
      {isVerified && (
        <form onSubmit={(e) => { e.preventDefault(); add(text); }} className="mt-2 flex gap-2">
          <input list="dv-fish-list" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={tr('Add a fish or animal you saw')} className="min-w-0 flex-1 rounded border border-gray-300 px-2.5 py-1.5 text-sm" />
          <datalist id="dv-fish-list">{Array.from(new Set(COMMON)).map((c) => <option key={c} value={tr(c)} />)}</datalist>
          <button disabled={text.trim().length < 2} className="rounded-full bg-sky-600 px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{tr('Add')}</button>
        </form>
      )}
      {err && <p role="alert" className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
