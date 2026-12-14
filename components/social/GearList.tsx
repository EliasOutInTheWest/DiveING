'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { AFFILIATE_NOTE, affiliate, safeUrl } from '@/lib/affiliate';

type Gear = { id: string; name: string; category: string; url: string | null; note: string | null };
const CATS: [string, string][] = [
  ['suit', '🧥 Suit'], ['mask', '🥽 Mask'], ['fins', '🦶 Fins'], ['bcd', '🎽 BCD'], ['regulator', '🫧 Regulator'],
  ['computer', '⌚ Computer'], ['light', '🔦 Light'], ['camera', '📷 Camera'], ['other', '🎒 Other'],
];
const catLabel = (c: string) => CATS.find((x) => x[0] === c)?.[1] ?? '🎒 Other';

export default function GearList({ userId, isMe }: { userId: string; isMe: boolean }) {
  const { isVerified } = useAuth();
  const [items, setItems] = useState<Gear[] | null>(null);
  const [name, setName] = useState('');
  const [cat, setCat] = useState('other');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('gear_items').select('id,name,category,url,note').eq('user_id', userId).order('created_at', { ascending: false });
    setItems((data ?? []) as Gear[]);
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (url.trim() && !safeUrl(url)) return setErr('Please paste a full link starting with https://');
    setBusy(true);
    const { error } = await supabase.from('gear_items').insert({ name: name.trim(), category: cat, url: url.trim() || null, note: note.trim() || null });
    setBusy(false);
    if (error) return setErr(error.message);
    setName(''); setUrl(''); setNote('');
    load();
  }
  async function remove(id: string) {
    setItems((l) => (l ? l.filter((g) => g.id !== id) : l));
    await supabase.from('gear_items').delete().eq('id', id);
  }

  if (items === null) return <p className="py-8 text-center text-sm text-gray-500">Loading…</p>;
  const anyAmazon = items.some((g) => affiliate(g.url)?.amazon);

  return (
    <div>
      {isMe && isVerified && (
        <form onSubmit={add} className="mb-4 space-y-2 rounded-xl bg-gray-100 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add gear</div>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="e.g. Scubapro Hydros Pro BCD" className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-sm" />
          <div className="flex gap-2">
            <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded border border-gray-300 px-2 py-1.5 text-sm">
              {CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (Amazon or any shop)" className="min-w-0 flex-1 rounded border border-gray-300 px-2.5 py-1.5 text-sm" />
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Why do you like it? (optional)" className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-sm" />
          {err && <p role="alert" className="text-xs text-red-600">{err}</p>}
          <button disabled={busy || !name.trim()} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Adding…' : 'Add'}</button>
          <p className="text-[10px] text-gray-500">Tip: paste the full Amazon product link from the address bar (short amzn.to links can not be turned into affiliate links).</p>
        </form>
      )}

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">{isMe ? 'Add the gear you dive with. Others can see it and find it in the shop.' : 'No gear listed yet.'}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((g) => {
            const link = affiliate(g.url);
            return (
              <li key={g.id} className="flex items-center gap-3 rounded-xl bg-gray-100 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-gray-500">{catLabel(g.category)}</div>
                  <div className="truncate text-sm font-semibold text-gray-900">{g.name}</div>
                  {g.note && <div className="text-xs text-gray-600">{g.note}</div>}
                </div>
                {link && (
                  <a href={link.href} target="_blank" rel="noopener noreferrer sponsored nofollow" className="shrink-0 rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white">
                    {link.amazon ? 'Amazon ↗' : 'Shop ↗'}
                  </a>
                )}
                {isMe && <button onClick={() => remove(g.id)} aria-label={`Remove ${g.name}`} className="shrink-0 text-gray-400 hover:text-red-600">✕</button>}
              </li>
            );
          })}
        </ul>
      )}
      {anyAmazon && <p className="mt-3 text-[10px] text-gray-500">{AFFILIATE_NOTE}</p>}
    </div>
  );
}
