'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import ActivityChips from '@/components/ActivityChips';
import Glyph from '@/components/Glyph';
import { activityOf } from '@/lib/activities';
import { useInView, usePrefersReducedMotion } from '@/components/landing/hooks';

// Example spots on a drawn map (800 x 520). Nothing here comes from the database.
const PINS = [
  { id: 'd1', act: 'diving', x: 204, y: 156, name: 'Easy Reef' },
  { id: 'd2', act: 'diving', x: 142, y: 322, name: 'Kelp Garden' },
  { id: 'd3', act: 'diving', x: 286, y: 398, name: 'Wreck Point' },
  { id: 'p1', act: 'paddling', x: 346, y: 120, name: 'Calm Bay' },
  { id: 'p2', act: 'paddling', x: 640, y: 210, name: 'Mirror Lake' },
  { id: 'h1', act: 'hiking', x: 588, y: 66, name: 'Summit Trail' },
  { id: 'h2', act: 'hiking', x: 690, y: 344, name: 'Falls Walk' },
  { id: 'c1', act: 'camping', x: 520, y: 302, name: 'Pine Camp' },
  { id: 'c2', act: 'camping', x: 670, y: 452, name: 'Meadow Camp' },
  { id: 'b1', act: 'biking', x: 490, y: 172, name: 'Ridge Loop' },
  { id: 'b2', act: 'biking', x: 574, y: 424, name: 'Forest Park' },
  { id: 'k1', act: 'climbing', x: 716, y: 112, name: 'Granite Crag' },
  { id: 't1', act: 'tennis', x: 506, y: 456, name: 'Harbour Courts' },
  { id: 'v1', act: 'volleyball', x: 436, y: 402, name: 'Beach Court' },
];
const ROUTE = 'M386 300 C344 306 318 270 298 236 S240 178 208 164';

export default function MapDemo() {
  const [chosen, setChosen] = useState<string[]>([]);
  const [ref, seen] = useInView<HTMLDivElement>(0.3);

  const reduced = usePrefersReducedMotion();

  const visible = (act: string) => chosen.length === 0 || chosen.includes(act);
  const shown = useMemo(() => PINS.filter((p) => visible(p.act)).length, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = (x: number, y: number) => ({ left: `${x / 8}%`, top: `${y / 5.2}%` });

  return (
    <div className="lp-mapdemo">
      <div className="lp-mapdemo-side">
        <h2 className="lp-display lp-h2">Only what you love stays on the map.</h2>
        <p className="lp-lead">
          Switch an activity on and the pins for everything else fade out. Your choice is saved to your profile, and the
          feed follows it too.
        </p>
        <ActivityChips light only={['diving', 'hiking', 'camping', 'biking', 'climbing', 'paddling', 'tennis', 'volleyball']} value={chosen} onChange={setChosen} className="mt-5" />
        <p className="lp-count" aria-live="polite">
          {shown} of {PINS.length} example spots shown
        </p>
        <p className="lp-fine">Preview with example spots, not real places.</p>
      </div>

      <div ref={ref} className="lp-mapframe" data-seen={seen} role="img" aria-label="Example map with spots for eight activities">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/map.svg" alt="" width={800} height={520} loading="lazy" decoding="async" />
        <div className={`lp-route ${visible('diving') ? 'is-on' : ''}`}>
          <svg viewBox="0 0 800 520">
            <path d={ROUTE} pathLength={100} className="lp-route-line" />
            <path d={ROUTE} className="lp-route-dots" />
            {!reduced && (
              <g>
                <g transform="translate(-1 -3)">
                  <path d="M-17 -2 H15 Q13 8 7 9 H-11 Q-16 7 -17 -2 Z" fill="#fff" stroke="#0b3a56" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M-16 1.6 H14" stroke="#0369a1" strokeWidth="3" />
                  <path d="M-8 -2.6 L-5 -11 H5 L8 -2.6 Z" fill="#f97316" stroke="#0b3a56" strokeWidth="1.4" strokeLinejoin="round" />
                </g>
                <animateMotion dur="7s" repeatCount="indefinite" path={ROUTE} calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.5 1" />
              </g>
            )}
          </svg>
        </div>
        <span className="lp-harbour" style={pos(388, 299)}>
          <Glyph name="school" size={17} />
        </span>
        {PINS.map((p, i) => {
          const a = activityOf(p.act);
          return (
            <span
              key={p.id}
              className="lp-mpin"
              data-on={visible(p.act)}
              title={`${a.label}: ${p.name}`}
              style={{ ...pos(p.x, p.y), '--c': a.color, '--i': i } as CSSProperties}
            >
              <svg viewBox="0 0 48 60" aria-hidden="true">
                <path d="M24 58 C17 46 3 37 3 23.5 A21 21 0 1 1 45 23.5 C45 37 31 46 24 58 Z" fill="var(--c)" stroke="#fff" strokeWidth="3.4" />
                <circle cx="24" cy="23.5" r="14.5" fill="#fff" />
              </svg>
              <Glyph name={p.act} size={16} width={2.5} />
            </span>
          );
        })}
        <span className="lp-mapframe-tag">Preview</span>
      </div>
    </div>
  );
}
