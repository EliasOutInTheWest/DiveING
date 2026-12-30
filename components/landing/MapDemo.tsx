'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { ACTIVITIES, activityOf, deepColor, GROUPS, type ActivityGroup } from '@/lib/activities';
import { useInView } from '@/components/landing/hooks';
import { live, tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// Example spots on a drawn map (800 x 520, tools/art/extras.mjs). Nothing here comes from the database.
// In this order they come and go while everything is shown.
const PINS = live([
  { act: 'diving', x: 204, y: 156, name: 'Easy Reef' },
  { act: 'tennis', x: 523, y: 478, name: 'Harbour Courts' },
  { act: 'hiking', x: 588, y: 90, name: 'Summit Trail' },
  { act: 'sailing', x: 232, y: 262, name: 'West Harbour' },
  { act: 'soccer', x: 628, y: 304, name: 'Meadow Field' },
  { act: 'camping', x: 670, y: 474, name: 'Meadow Camp' },
  { act: 'climbing', x: 694, y: 124, name: 'Granite Crag' },
  { act: 'volleyball', x: 422, y: 354, name: 'Beach Court' },
  { act: 'paddling', x: 350, y: 170, name: 'Calm Bay' },
  { act: 'biking', x: 490, y: 170, name: 'Ridge Loop' },
  { act: 'golf', x: 726, y: 408, name: 'Pine Links' },
  { act: 'diving', x: 286, y: 398, name: 'Wreck Point' },
  { act: 'skiing', x: 764, y: 84, name: 'North Bowl' },
  { act: 'basketball', x: 500, y: 304, name: 'Town Hoops' },
  { act: 'rowing', x: 604, y: 206, name: 'Mirror Lake' },
  { act: 'skateboarding', x: 476, y: 416, name: 'Concrete Bowl' },
  { act: 'snorkeling', x: 318, y: 84, name: 'Star Bay' },
  { act: 'running', x: 736, y: 194, name: 'Lakeside Track' },
  { act: 'baseball', x: 552, y: 178, name: 'Cove Diamond' },
  { act: 'surfing', x: 348, y: 266, name: 'Long Beach' },
  { act: 'camping', x: 574, y: 376, name: 'Pine Camp' },
  { act: 'riding', x: 772, y: 330, name: 'Hill Stables' },
  { act: 'swimming', x: 486, y: 330, name: 'Town Pool' },
  { act: 'diving', x: 142, y: 322, name: 'Kelp Garden' },
  { act: 'iceskating', x: 536, y: 284, name: 'Winter Rink' },
  { act: 'hiking', x: 700, y: 334, name: 'Falls Walk' },
  { act: 'fishing', x: 386, y: 352, name: 'Lighthouse Rock' },
  { act: 'tabletennis', x: 604, y: 456, name: 'Park Tables' },
  { act: 'paddling', x: 676, y: 210, name: 'Lake Dock' },
  { act: 'biking', x: 590, y: 414, name: 'Forest Park' },
], 'name');
const ROUTE = 'M386 300 C344 306 318 270 298 236 S240 178 208 164';
const STEP_MS = 2000;
const SHOWN = 5; // never more pins than this while everything is shown
const ROOM = 140; // on the map, between two pins

// a new pin needs room: what is too close to it leaves, and so does the oldest one
function arrive(i: number, there: number[]): number[] {
  const free = there.filter((k) => k !== i && Math.hypot(PINS[k].x - PINS[i].x, PINS[k].y - PINS[i].y) > ROOM);
  return [i, ...free].slice(0, SHOWN);
}
const FIRST = PINS.slice(0, SHOWN).reduce<number[]>((there, _, i) => arrive(i, there), []);

export default function MapDemo() {
  useLang();
  const [group, setGroup] = useState<ActivityGroup | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const [there, setThere] = useState<number[]>(FIRST);

  const all = !group && chosen.length === 0;
  useEffect(() => {
    if (!all || !seen) return;
    const el = ref.current;
    let next = SHOWN;
    setThere(FIRST);
    const id = window.setInterval(() => {
      const r = el?.getBoundingClientRect();
      if (document.hidden || !r || r.bottom < 0 || r.top > window.innerHeight) return;
      const i = next++ % PINS.length;
      setThere((t) => (t.includes(i) ? t : arrive(i, t)));
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [all, seen, ref]);

  const visible = useMemo(
    () => PINS.map((p, i) => (chosen.length > 0 ? chosen.includes(p.act) : group ? activityOf(p.act).group === group : there.includes(i))),
    [chosen, group, there]
  );
  const shown = visible.filter(Boolean).length;
  const route = PINS.some((p, i) => p.act === 'diving' && p.x === 204 && visible[i]);
  const pos = (x: number, y: number) => ({ left: `${x / 8}%`, top: `${y / 5.2}%` });
  const toggle = (v: string) => setChosen((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]));

  return (
    <div className="lp-mapdemo">
      <div className="lp-mapdemo-side">
        <h2 className="lp-display lp-h2">{tr('Only what you love stays on the map.')}</h2>
        <p className="lp-lead">
          {tr('Choose your sports and the pins for everything else fade out. Your choice is saved to your profile, and the feed follows it too.')}
        </p>
        <div className="lp-tabs" role="group" aria-label={tr('Groups of sports')}>
          {[{ value: null, short: tr('All') }, ...GROUPS].map((g) => (
            <button
              key={g.short}
              type="button"
              aria-pressed={group === g.value}
              onClick={() => {
                setGroup(g.value);
                setChosen([]);
              }}
            >
              {g.short}
            </button>
          ))}
        </div>
        <div className={`lp-picks ${group ? '' : 'is-all'}`} role="group" aria-label={tr('Sports')}>
          {ACTIVITIES.filter((a) => !group || a.group === group).map((a) => {
            const on = chosen.includes(a.value);
            return (
              <button
                key={a.value}
                type="button"
                aria-pressed={on}
                aria-label={a.label}
                title={a.label}
                onClick={() => toggle(a.value)}
                style={{ '--c': a.color, '--d': deepColor(a.color) } as CSSProperties}
              >
                <Glyph name={a.value} size={19} width={2.1} />
                {group && <span>{a.label}</span>}
              </button>
            );
          })}
        </div>
        <p className="lp-count" aria-live="polite">
          {all
            ? tr('{ACTIVITIES} sports, a few of them at a time', { ACTIVITIES: ACTIVITIES.length })
            : trn('{x}{n} example spot shown', '{x}{n} example spots shown', shown, { x: chosen.length > 0 && !group ? `${ACTIVITIES.filter((a) => chosen.includes(a.value)).map((a) => a.label).join(', ')}: ` : '' })}
        </p>
        <p className="lp-fine">{tr('Preview with example spots, not real places.')}</p>
      </div>

      <div ref={ref} className="lp-mapframe" data-stage="" data-seen={seen} data-calm={!all} role="img" aria-label={tr('Example map with spots, courts and fields for many sports')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/map.svg" alt="" width={800} height={520} loading="lazy" decoding="async" />
        <div className={`lp-route ${route ? 'is-on' : ''}`}>
          <svg viewBox="0 0 800 520">
            <path d={ROUTE} pathLength={100} className="lp-route-line" />
            <path d={ROUTE} className="lp-route-dots" />
          </svg>
          {/* the boat is a drawing of its own, as big as the map, and only that one moves (lp-boat in landing.css) */}
          <svg viewBox="0 0 800 520" className="lp-boat">
            <path d="M-18 -5 H14 Q12 5 6 6 H-12 Q-17 4 -18 -5 Z" fill="#fff" stroke="#0b3a56" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M-17 -1.4 H13" stroke="#0369a1" strokeWidth="3" />
            <path d="M-9 -5.6 L-6 -14 H4 L7 -5.6 Z" fill="#f97316" stroke="#0b3a56" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </div>
        <span className="lp-harbour" style={pos(388, 299)}>
          <Glyph name="school" size={17} />
        </span>
        {PINS.map((p, i) => {
          const a = activityOf(p.act);
          return (
            <span key={p.name} className="lp-mpin" data-on={visible[i]} title={`${a.label}: ${p.name}`} style={{ ...pos(p.x, p.y), '--c': a.color, '--i': i % 12 } as CSSProperties}>
              <svg viewBox="0 0 48 60" aria-hidden="true">
                <ellipse cx="24" cy="57.5" rx="11" ry="3.6" fill="#02141e" opacity=".34" />
                <path d="M24 58 C17 46 3 37 3 23.5 A21 21 0 1 1 45 23.5 C45 37 31 46 24 58 Z" fill="var(--c)" stroke="#fff" strokeWidth="3.4" />
                <circle cx="24" cy="23.5" r="14.5" fill="#fff" />
              </svg>
              <Glyph name={p.act} size={16} width={2.5} />
            </span>
          );
        })}
        <span className="lp-mapframe-tag">{tr('Preview')}</span>
      </div>
    </div>
  );
}
