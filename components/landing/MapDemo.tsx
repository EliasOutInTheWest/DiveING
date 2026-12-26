'use client';

import { useState, type CSSProperties } from 'react';
import ActivityChips from '@/components/ActivityChips';
import Glyph from '@/components/Glyph';
import { activityOf } from '@/lib/activities';
import type { ChartBand } from '@/lib/chart';

// The island of the hero as a flat chart that works like the real map: activities and layers can be switched.
const PINS: { act: string; x: number; z: number; name: string }[] = [
  { act: 'diving', x: -3.2, z: 6.6, name: 'Easy Reef' },
  { act: 'diving', x: -8, z: 5.6, name: 'Kelp Garden' },
  { act: 'diving', x: 3, z: 7.2, name: 'Wreck Point' },
  { act: 'hiking', x: -4.2, z: -5.2, name: 'Summit Trail' },
  { act: 'hiking', x: 8.2, z: -1.6, name: 'East Lookout' },
  { act: 'camping', x: -7.4, z: 0.6, name: 'Pine Camp' },
  { act: 'camping', x: 8.4, z: -6.2, name: 'Hut on the Saddle' },
  { act: 'biking', x: 0.6, z: -3.4, name: 'Ridge Loop' },
  { act: 'climbing', x: 4.3, z: -4.3, name: 'Granite Crag' },
  { act: 'paddling', x: 5.2, z: 1.4, name: 'Calm Bay' },
];

type Layers = { lines: boolean; wind: boolean; current: boolean };

type Props = { bands: ChartBand[]; routes: { trail: string; bike: string; boat: string }; depths: { x: number; z: number; m: number }[] };

export default function MapDemo({ bands, routes, depths }: Props) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>('Easy Reef');
  const [layers, setLayers] = useState<Layers>({ lines: true, wind: false, current: false });
  const has = (act: string) => chosen.length === 0 || chosen.includes(act);
  const shown = PINS.filter((p) => has(p.act));
  const flip = (k: keyof Layers) => setLayers((l) => ({ ...l, [k]: !l[k] }));

  return (
    <div className="lp-demo">
      <div className="lp-demo-say">
        <h2 className="lp-h2">Only what you love stays on the map</h2>
        <p className="lp-lead">This is the island from above, drawn like the real map. Pick your activities and the other pins go away. Then switch on what you want to know about the water and the weather.</p>

      </div>
      <div className="lp-demo-set">
        <h3 className="lp-h4">Activities</h3>
        <ActivityChips value={chosen} onChange={setChosen} />

        <h3 className="lp-h4">Layers</h3>
        <div className="lp-switches">
          {([['lines', 'contour', 'Depth lines'], ['wind', 'wind', 'Wind'], ['current', 'wave', 'Current']] as [keyof Layers, string, string][]).map(([k, icon, label]) => (
            <button key={k} type="button" role="switch" aria-checked={layers[k]} onClick={() => flip(k)}>
              <Glyph name={icon} size={20} />
              {label}
              <i aria-hidden="true" />
            </button>
          ))}
        </div>
        <p className="lp-fine" aria-live="polite">
          {shown.length} of {PINS.length} spots shown. The island is an example, the real map has real places.
        </p>
      </div>

      <div className="lp-chart">
        <svg viewBox="-10 -10 20 20" role="img" aria-label="Chart of the example island">
          <rect x="-10" y="-10" width="20" height="20" fill="#1f6f98" />
          {bands.map((b) => (
            <path key={b.level} d={b.d} fill={b.color} fillRule="evenodd" />
          ))}
          <g fill="none" stroke="#0e2a3f" strokeLinejoin="round">
            {bands.map((b) =>
              b.level === 0 ? (
                <path key={b.level} d={b.d} strokeWidth="0.055" />
              ) : b.level > 0 ? (
                <path key={b.level} d={b.d} strokeWidth="0.018" opacity="0.5" />
              ) : (
                <path key={b.level} d={b.d} strokeWidth="0.03" className="lp-fade" opacity={layers.lines ? 0.75 : 0} />
              )
            )}
          </g>
          <g className="lp-fade" opacity={layers.lines ? 1 : 0} fontSize="0.34" fill="#0e2a3f" textAnchor="middle">
            {depths.map((d) => (
              <text key={`${d.x},${d.z}`} x={d.x} y={d.z} fill={d.m > 38 ? '#ffffff' : '#0e2a3f'}>
                {d.m}
              </text>
            ))}
          </g>
          <g fill="none" stroke="#d0157f" strokeWidth="0.09" strokeDasharray="0.26 0.17">
            <path d={routes.trail} className="lp-fade" opacity={has('hiking') ? 1 : 0} />
            <path d={routes.bike} className="lp-fade" opacity={has('biking') ? 1 : 0} />
            <path d={routes.boat} className="lp-fade" opacity={has('diving') ? 1 : 0} />
          </g>
          {layers.current && (
            <g className="lp-flow" fill="none" stroke="#ffffff" strokeWidth="0.1" strokeLinecap="round" strokeDasharray="0.9 1.1">
              <path d="M-10 8.9C-6 7.7-4 9.3 0 8.7S7 7.4 10 8" />
              <path d="M-10 7.2C-7 6.4-4 8.1 0 7.8S6 6 10 6.8" />
              <path d="M-10 5.5C-7 5-2 6 1 6.3S7 5 10 5.5" />
            </g>
          )}
          {layers.wind && (
            <g fill="#0e2a3f">
              {Array.from({ length: 25 }, (_, i) => {
                const x = -8 + (i % 5) * 4;
                const y = -8 + Math.floor(i / 5) * 4;
                return <path key={i} transform={`translate(${x} ${y}) rotate(${(56 + 14 * Math.sin(x * 0.4 + y * 0.3)).toFixed(1)})`} d="M0-.55.32.38 0 .16-.32.38Z" stroke="#fff" strokeWidth="0.06" />;
              })}
            </g>
          )}
        </svg>
        {PINS.map((p) => {
          const a = activityOf(p.act);
          return (
            <button
              key={p.name}
              type="button"
              className="lp-cpin"
              data-on={has(p.act)}
              data-open={open === p.name}
              tabIndex={has(p.act) ? 0 : -1}
              onClick={() => setOpen((v) => (v === p.name ? null : p.name))}
              aria-label={`${p.name}, ${a.label}`}
              style={{ left: `${(p.x + 10) * 5}%`, top: `${(p.z + 10) * 5}%`, '--act': a.color } as CSSProperties}
            >
              <span>
                <Glyph name={p.act} size={18} width={2.2} />
              </span>
              <b>{p.name}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
