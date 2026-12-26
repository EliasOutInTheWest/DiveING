'use client';

import Glyph from '@/components/Glyph';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';

type Row = { species: string; species_name: string; seen_by: number; i_saw: boolean };

const COMMON = [
  'Lingcod', 'Wolf eel', 'Giant Pacific octopus', 'Rockfish', 'Cabezon', 'Sunflower sea star', 'Ling cod', 'Kelp greenling',
  'Harbour seal', 'Steller sea lion', 'Dungeness crab', 'Red rock crab', 'Plumose anemone', 'Nudibranch', 'Giant plumose anemone',
  'Spiny dogfish', 'Pacific spiny lumpsucker', 'Clownfish', 'Moray eel', 'Parrotfish', 'Sea turtle', 'Reef shark', 'Manta ray', 'Lionfish',
  'Angelfish', 'Barracuda', 'Grouper', 'Seahorse', 'Cuttlefish', 'Stingray',
];

export default function FishSection({ spotId }: { spotId: string }) {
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
    const n = name.trim();
    if (n.length < 2) return;
    setErr('');
    const { error } = await supabase.from('fish_sightings').insert({ spot_id: spotId, species: n.toLowerCase(), species_name: n });
    if (error && !/duplicate/i.test(error.message)) return setErr(error.message);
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
        <Glyph name="fish" size={17} /> Seen here
      </div>
      {rows === null ? (
        <p className="mt-1 text-sm text-gray-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-1 text-sm text-gray-500">No sightings yet.{isVerified ? ' Add what you saw!' : ' Log in to add what you saw.'}</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {rows.map((r) => (
            <button
              key={r.species}
              onClick={() => (isVerified ? (r.i_saw ? remove(r.species) : add(r.species_name)) : undefined)}
              title={isVerified ? (r.i_saw ? 'Tap to remove your sighting' : 'Tap if you saw it too') : undefined}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.i_saw ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800'}`}
            >
              {r.species_name} · {r.seen_by}
            </button>
          ))}
        </div>
      )}
      {isVerified && (
        <form onSubmit={(e) => { e.preventDefault(); add(text); }} className="mt-2 flex gap-2">
          <input list="dv-fish-list" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder="Add a fish or animal you saw" className="min-w-0 flex-1 rounded border border-gray-300 px-2.5 py-1.5 text-sm" />
          <datalist id="dv-fish-list">{Array.from(new Set(COMMON)).map((c) => <option key={c} value={c} />)}</datalist>
          <button disabled={text.trim().length < 2} className="rounded-full bg-sky-600 px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Add</button>
        </form>
      )}
      {err && <p role="alert" className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
