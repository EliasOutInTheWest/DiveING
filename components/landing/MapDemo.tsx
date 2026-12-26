'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import ActivityChips from '@/components/ActivityChips';
import Glyph from '@/components/Glyph';
import { activityOf } from '@/lib/activities';
import { useInView, usePrefersReducedMotion } from '@/components/landing/hooks';

// Example spots on a drawn map (800 x 520). Nothing here comes from the database.
const PINS = [
  { id: 'd1', act: 'diving', x: 190, y: 190, name: 'Easy Reef' },
  { id: 'd2', act: 'diving', x: 62, y: 338, name: 'Kelp Garden' },
  { id: 'd3', act: 'diving', x: 268, y: 398, name: 'Wreck Point' },
  { id: 'p1', act: 'paddling', x: 338, y: 112, name: 'Calm Bay' },
  { id: 'p2', act: 'paddling', x: 640, y: 200, name: 'Mirror Lake' },
  { id: 'h1', act: 'hiking', x: 588, y: 92, name: 'Summit Trail' },
  { id: 'h2', act: 'hiking', x: 706, y: 318, name: 'Falls Walk' },
  { id: 'c1', act: 'camping', x: 520, y: 306, name: 'Pine Camp' },
  { id: 'c2', act: 'camping', x: 688, y: 446, name: 'Meadow Camp' },
  { id: 'b1', act: 'biking', x: 468, y: 196, name: 'Ridge Loop' },
  { id: 'b2', act: 'biking', x: 574, y: 424, name: 'Forest Park' },
  { id: 'k1', act: 'climbing', x: 716, y: 106, name: 'Granite Crag' },
];
const ROUTE = 'M388 298 C330 316 300 256 262 240 S214 214 192 196';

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
        <ActivityChips light value={chosen} onChange={setChosen} className="mt-5" />
        <p className="lp-count" aria-live="polite">
          {shown} of {PINS.length} example spots shown
        </p>
        <p className="lp-fine">Preview with example spots, not real places.</p>
      </div>

      <div ref={ref} className="lp-mapframe" data-seen={seen} role="img" aria-label="Example map with spots for six activities">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/map.webp" alt="" width={1500} height={975} loading="lazy" decoding="async" />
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
        <span className="lp-harbour" style={pos(388, 298)}>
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
              </svg>
              <Glyph name={p.act} size={18} width={2.3} />
            </span>
          );
        })}
        <span className="lp-mapframe-tag">Preview</span>
      </div>
    </div>
  );
}
