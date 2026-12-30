'use client';

import { useState } from 'react';
import Glyph from '@/components/Glyph';
import Modal from '@/components/guest/Modal';
import { ACTIVITIES, activityOf, deepColor, GROUPS, MAIN_ACTIVITIES, type Activity } from '@/lib/activities';
import { tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Props = {
  value: string[]; // chosen activities, empty = all
  onChange: (next: string[]) => void;
  showAll?: boolean; // show the "All" chip (default: yes)
  dark?: boolean; // for dark backgrounds (feed)
  light?: boolean; // for light backgrounds (start page)
  compact?: boolean; // smaller chips, icons only on small screens
  full?: boolean; // every activity, sorted into groups (settings)
  only?: string[]; // exactly these, without the "More" button (start page)
  className?: string;
};

const ROW = 6; // buttons in the row, the rest is behind "More"

// Row of activity buttons. Click to choose, click again to remove. Nothing chosen means: show everything.
// The row shows your own choice first, then the usual ones. "More" opens the whole list.
export default function ActivityChips({ value, onChange, showAll = true, dark = false, light = false, compact = false, full = false, only, className }: Props) {
  useLang();
  const [open, setOpen] = useState(false);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  const size = compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';
  const idle = light
    ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
    : dark
      ? 'border-white/30 bg-black/35 text-white backdrop-blur hover:bg-black/55'
      : 'border-white/20 bg-white/10 text-white/85 hover:bg-white/20';

  const chip = (a: Activity, words = !compact) => {
    const on = value.includes(a.value);
    return (
      <button
        key={a.value}
        type="button"
        onClick={() => toggle(a.value)}
        aria-pressed={on}
        aria-label={a.label}
        title={a.label}
        className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${size} ${on ? 'text-white' : idle}`}
        style={on ? { backgroundColor: deepColor(a.color), borderColor: a.color } : undefined}
      >
        <Glyph name={a.value} size={compact ? 15 : 17} width={2.1} />
        <span className={words ? undefined : 'hidden sm:inline'}>{a.label}</span>
      </button>
    );
  };

  const all = showAll && (
    <button
      type="button"
      onClick={() => onChange([])}
      aria-pressed={value.length === 0}
      className={`rounded-full border font-medium ${size} ${value.length === 0 ? (light ? 'border-slate-900 bg-slate-900 !text-white dv-keep' : 'border-white bg-white !text-slate-900 dv-keep') : idle}`}
    >
      {tr('All')}
    </button>
  );

  if (full) {
    return (
      <div className={className} role="group" aria-label={tr('Activities')}>
        {all && <div className="mb-3">{all}</div>}
        <Groups chip={(a) => chip(a, true)} />
      </div>
    );
  }

  let row: Activity[];
  if (only) row = only.map((v) => activityOf(v));
  else {
    const mine = value.map((v) => activityOf(v));
    row = [...mine, ...MAIN_ACTIVITIES.filter((a) => !mine.includes(a))].slice(0, ROW);
  }
  const hidden = value.filter((v) => !row.some((a) => a.value === v)).length;

  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ''}`} role="group" aria-label={tr('Activities')}>
      {all}
      {row.map((a) => chip(a))}
      {!only && (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" title={tr('All activities')} className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${size} ${hidden > 0 ? 'border-white bg-white !text-slate-900 dv-keep' : idle}`}>
          <Glyph name="plus" size={compact ? 15 : 17} width={2.4} />
          <span>{hidden > 0 ? tr('{hidden} more', { hidden }) : <><span className={compact ? 'hidden sm:inline' : undefined}>{tr('{length} more', { length: ACTIVITIES.length - row.length })}</span>{compact && <span className="sm:hidden">{ACTIVITIES.length - row.length}</span>}</>}</span>
        </button>
      )}
      {open && (
        <Modal label={tr('Choose your activities')} onClose={() => setOpen(false)} wide>
          <h2 className="dv-title pr-10 text-xl">{tr('What are you up for?')}</h2>
          <p className="mt-1 text-gray-600">{tr('Choose as many as you like. The map and the feed show only these.')}</p>
          <div className="mt-4">
            <Picker value={value} onChange={onChange} />
          </div>
          <div className="dv-pickbar">
            <button type="button" onClick={() => onChange([])} disabled={value.length === 0} className="rounded-full border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-50">
              {tr('Show everything')}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-sky-600 px-6 py-2 font-semibold text-white hover:bg-sky-700">
              {value.length > 0 ? trn('Show {n} activity', 'Show {n} activities', value.length) : tr('Done')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Groups({ chip }: { chip: (a: Activity) => React.ReactNode }) {
  useLang();
  return (
    <div className="space-y-4">
      {GROUPS.map((g) => (
        <div key={g.value}>
          <h3 className="mb-2 text-sm font-semibold text-gray-600">{g.label}</h3>
          <div className="flex flex-wrap gap-1.5">{ACTIVITIES.filter((a) => a.group === g.value).map(chip)}</div>
        </div>
      ))}
    </div>
  );
}

// big buttons with the icon in its own colour
function Picker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  useLang();
  return (
    <div className="space-y-5">
      {GROUPS.map((g) => (
        <section key={g.value} aria-label={g.label}>
          <h3 className="mb-2 font-semibold text-gray-600">{g.label}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {ACTIVITIES.filter((a) => a.group === g.value).map((a) => {
              const on = value.includes(a.value);
              return (
                <button key={a.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== a.value) : [...value, a.value])} className="dv-pick" style={{ ['--act' as string]: a.color }}>
                  <span className="dv-pick-ico">
                    <Glyph name={a.value} size={24} width={2} />
                  </span>
                  {a.label}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
