'use client';

import Glyph from '@/components/Glyph';
import { ACTIVITIES, deepColor } from '@/lib/activities';

type Props = {
  value: string[]; // chosen activities, empty = all
  onChange: (next: string[]) => void;
  showAll?: boolean; // show the "All" chip (default: yes)
  dark?: boolean; // for dark backgrounds (feed)
  light?: boolean; // for light backgrounds (start page)
  compact?: boolean; // smaller chips, emoji only on small screens
  className?: string;
};

// Row of activity buttons. Click to choose, click again to remove.
// Nothing chosen means: show everything.
export default function ActivityChips({ value, onChange, showAll = true, dark = false, light = false, compact = false, className }: Props) {
  function toggle(v: string) {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  }

  const size = compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';
  const idle = light
    ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
    : dark
    ? 'border-white/30 bg-black/35 text-white backdrop-blur hover:bg-black/55'
    : 'border-white/20 bg-white/10 text-white/85 hover:bg-white/20';

  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ''}`} role="group" aria-label="Activities">
      {showAll && (
        <button
          type="button"
          onClick={() => onChange([])}
          aria-pressed={value.length === 0}
          className={`rounded-full border font-medium ${size} ${
            value.length === 0 ? (light ? 'border-slate-900 bg-slate-900 !text-white dv-keep' : 'border-white bg-white !text-slate-900 dv-keep') : idle
          }`}
        >
          All
        </button>
      )}
      {ACTIVITIES.map((a) => {
        const on = value.includes(a.value);
        return (
          <button
            key={a.value}
            type="button"
            onClick={() => toggle(a.value)}
            aria-pressed={on}
            title={a.label}
            className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${size} ${on ? 'text-white' : idle}`}
            style={on ? { backgroundColor: deepColor(a.color), borderColor: a.color } : undefined}
          >
            <Glyph name={a.value} size={compact ? 15 : 17} width={2.1} />
            <span className={compact ? 'hidden sm:inline' : undefined}>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}
