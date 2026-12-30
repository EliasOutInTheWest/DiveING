'use client';

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { activityOf } from '@/lib/activities';
import { providerName, providerTypeOf } from '@/lib/providers';
import type { School, Selection, Spot } from '@/lib/types';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// Accents and capitals do not matter: "ile" finds "Île"
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Hit = { sel: Selection; name: string; sub: string; icon: string; color: string; sign: boolean; rank: number };

export default function MapSearch({ spots, schools, onSelect, start = '' }: { spots: Spot[]; schools: School[]; onSelect: (s: Selection) => void; start?: string }) {
  useLang();
  const [q, setQ] = useState(start);
  const [open, setOpen] = useState(start.length > 1);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    if (words.length === 0 || q.trim().length < 2) return [];
    const rank = (name: string) => {
      const n = plain(name);
      if (!words.every((w) => n.includes(w))) return -1;
      return n.startsWith(words[0]) ? 0 : n.includes(` ${words[0]}`) ? 1 : 2;
    };
    const out: Hit[] = [];
    for (const s of spots) {
      const r = rank(s.name);
      const a = activityOf(s.activity);
      if (r >= 0) out.push({ sel: { kind: 'spot', id: s.id }, name: s.name, sub: a.spot, icon: a.value, color: a.color, sign: false, rank: r });
    }
    for (const s of schools) {
      const r = rank(s.name);
      if (r >= 0) out.push({ sel: { kind: 'school', id: s.id }, name: s.name, sub: providerName(s.activity, s.provider_type), icon: providerTypeOf(s.provider_type).value, color: '#ea580c', sign: true, rank: r });
    }
    return out.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)).slice(0, 8);
  }, [q, spots, schools]);

  function pick(h: Hit) {
    onSelect(h.sel);
    setOpen(false);
    setQ('');
    input.current?.blur();
  }

  const show = open && q.trim().length >= 2;
  return (
    <div className="dv-search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}>
      <Glyph name="search" size={20} />
      <input
        ref={input}
        type="search"
        value={q}
        placeholder={tr('Search spots and schools')}
        aria-label={tr('Search spots and schools')}
        role="combobox"
        aria-expanded={show}
        aria-controls="dv-hits"
        aria-activedescendant={show && hits[at] ? `dv-hit-${at}` : undefined}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAt((i) => Math.min(hits.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAt((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && hits[at]) pick(hits[at]);
          else if (e.key === 'Escape') {
            setOpen(false);
            input.current?.blur();
          }
        }}
      />
      {show && (
        <ul id="dv-hits" role="listbox" className="dv-hits">
          {hits.length === 0 && <li className="px-3 py-3 text-sm text-gray-600">{tr('Nothing found with this name.')}</li>}
          {hits.map((h, i) => (
            <li key={`${h.sel.kind}:${h.sel.id}`} id={`dv-hit-${i}`} role="option" aria-selected={i === at}>
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => pick(h)}>
                <span className={`dv-sym ${h.sign ? 'dv-sym-sign' : ''}`} style={{ '--act': h.color } as CSSProperties}>
                  <Glyph name={h.icon} size={18} />
                </span>
                <span className="min-w-0">
                  <b className="block truncate">{h.name}</b>
                  <span className="block text-xs text-gray-600">{h.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
