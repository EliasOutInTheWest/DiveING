'use client';

import type { CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { ACTIVITIES } from '@/lib/activities';

type Props = {
  value: string[]; // chosen activities, empty = all
  onChange: (next: string[]) => void;
  showAll?: boolean; // show the "All" chip (default: yes)
  dark?: boolean; // on photos and videos (feed)
  compact?: boolean; // smaller, icons only on small screens
  className?: string;
};

// Row of activity buttons. Click to choose, click again to remove. Nothing chosen means: show everything.
// Looks: ".act-chip" in app/globals.css
export default function ActivityChips({ value, onChange, showAll = true, dark = false, compact = false, className }: Props) {
  function toggle(v: string) {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  }
  return (
    <div className={`act-chips ${dark ? 'act-chips-dark' : ''} ${compact ? 'act-chips-compact' : ''} ${className ?? ''}`} role="group" aria-label="Activities">
      {showAll && (
        <button type="button" onClick={() => onChange([])} aria-pressed={value.length === 0} className="act-chip act-chip-all">
          All
        </button>
      )}
      {ACTIVITIES.map((a) => (
        <button key={a.value} type="button" onClick={() => toggle(a.value)} aria-pressed={value.includes(a.value)} aria-label={a.label} title={a.label} className="act-chip" style={{ '--act': a.color } as CSSProperties}>
          <Glyph name={a.value} size={compact ? 17 : 19} />
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
