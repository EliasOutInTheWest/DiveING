'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { Sport } from '@/components/landing/Sports';
import { ACTIVITIES, activityOf, deepColor, readStoredActivities } from '@/lib/activities';
import { PACKING } from '@/lib/packing';

type Suit = 'wet' | 'dry';
const KG_TO_LB = 2.20462;

// Starting weights (lb) as a share of body weight, salt water, with a normal aluminium tank.
// Fresh water needs about 2.5 % of body weight less.
const WET = { '3 mm': 0.06, '5 mm': 0.08, '7 mm': 0.1 } as const;
const DRY = { Neoprene: 0.22, 'Trilaminate / other': 0.19 } as const;
type WetKey = keyof typeof WET;
type DryKey = keyof typeof DRY;

const LISTS: Record<Suit, string[]> = {
  wet: ['Wetsuit (right thickness)', 'Hood, gloves and boots', 'Mask, snorkel and fins', 'BCD and regulator', 'Dive computer or gauges', 'Weights and weight belt', 'Cutting tool and surface marker (SMB)', 'Defog, spare mask strap and O-rings', 'Towel, warm clothes, water and a snack', 'Certification card and logbook'],
  dry: ['Drysuit (check seals and zip)', 'Undergarment / thermals', 'Hood, dry gloves and boots / socks', 'Mask, snorkel and fins', 'BCD and regulator + drysuit inflator hose', 'Dive computer or gauges', 'Weights (more than a wetsuit, check buoyancy)', 'Cutting tool and surface marker (SMB)', 'Zip wax, spare seals and repair kit', 'Towel, warm clothes, water and a snack', 'Certification card and logbook'],
};

const round = (n: number) => Math.round(n);

// A packing list for every sport. Divers can choose the suit and get a guide for the weights.
export default function GearTools() {
  const [sport, setSport] = useState('diving');
  const [suit, setSuit] = useState<Suit>('wet');
  const [wetKey, setWetKey] = useState<WetKey>('5 mm');
  const [dryKey, setDryKey] = useState<DryKey>('Neoprene');
  const [kg, setKg] = useState(70);
  const [fresh, setFresh] = useState(false);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem('dv-checklist');
      if (raw) setDone(JSON.parse(raw));
    } catch {}
    // start with the first favourite of this visitor
    const mine = readStoredActivities()[0];
    if (mine) setSport(mine);
  }, []);
  function tick(k: string) {
    setDone((d) => {
      const n = { ...d, [k]: !d[k] };
      try {
        localStorage.setItem('dv-checklist', JSON.stringify(n));
      } catch {}
      return n;
    });
  }

  const share = suit === 'wet' ? WET[wetKey] : DRY[dryKey];
  const lbBody = kg * KG_TO_LB;
  const lb = Math.max(0, round(lbBody * (share - (fresh ? 0.025 : 0))));
  const diving = sport === 'diving';
  const a = activityOf(sport);
  const list = diving ? suit : sport; // the ticks are remembered per list
  const items = diving ? LISTS[suit] : PACKING[sport].items;
  const count = items.filter((it) => done[`${list}:${it}`]).length;
  function clear() {
    setDone((d) => {
      const n = Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith(`${list}:`)));
      try {
        localStorage.setItem('dv-checklist', JSON.stringify(n));
      } catch {}
      return n;
    });
  }

  const rows = useMemo(() => {
    const out: { kg: number; lb: number }[] = [];
    for (let w = 40; w <= 130; w += 5) out.push({ kg: w, lb: round(w * KG_TO_LB * (share - (fresh ? 0.025 : 0))) });
    return out;
  }, [share, fresh]);

  return (
    <div className="lp-gt">
      <div className="lp-gt-sports" role="group" aria-label="Choose your sport">
        {ACTIVITIES.map((x) => (
          <button key={x.value} type="button" aria-pressed={sport === x.value} aria-label={x.label} title={x.label} onClick={() => setSport(x.value)} style={{ '--c': x.color, '--d': deepColor(x.color) } as CSSProperties}>
            <Glyph name={x.value} size={21} width={2.1} />
          </button>
        ))}
      </div>

      <div className="lp-gt-grid">
        <section className="lp-gt-box" aria-label="Checklist">
          <h3>
            {a.label}: packing list
            <span>
              {count > 0 && (
                <button type="button" onClick={clear}>
                  Clear
                </button>
              )}
              {count}/{items.length}
            </span>
          </h3>
          <i className="lp-gt-bar" aria-hidden="true">
            <b style={{ transform: `scaleX(${count / items.length})` }} />
          </i>
          {diving && (
            <div className="lp-gt-tabs" role="group" aria-label="Your suit">
              {([['wet', 'Wetsuit'], ['dry', 'Drysuit']] as [Suit, string][]).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={suit === k} onClick={() => setSuit(k)} className={suit === k ? 'on' : ''}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <ul>
            {items.map((it) => {
              const k = `${list}:${it}`;
              return (
                <li key={k}>
                  <label>
                    <input type="checkbox" checked={!!done[k]} onChange={() => tick(k)} />
                    <span className={done[k] ? 'done' : ''}>{it}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {!diving && (
          <section className="lp-gt-box" aria-label="Good to know">
            <div key={sport} className="lp-gt-scene" data-water={a.group === 'water'} style={{ '--c': a.color } as CSSProperties}>
              <Sport value={sport} />
            </div>
            <h3>Before you go</h3>
            <ul className="lp-gt-tips">
              {PACKING[sport].tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <Link href={`/map?activity=${sport}`} className="lp-btn lp-btn-light">
              Show {a.label.toLowerCase()} on the map
            </Link>
          </section>
        )}
        {diving && (
        <section className="lp-gt-box" aria-label="Weight calculator">
          <h3>Weight calculator</h3>
          <label className="lp-gt-field">
            Your body weight
            <span className="lp-gt-kg">
              <input type="number" min={30} max={160} value={kg} onChange={(e) => setKg(Math.max(0, Math.min(200, Number(e.target.value) || 0)))} /> kg
              <em>({round(lbBody)} lb)</em>
            </span>
          </label>
          <input type="range" min={40} max={130} step={1} value={Math.max(40, Math.min(130, kg))} onChange={(e) => setKg(Number(e.target.value))} aria-label="Body weight" />

          <div className="lp-gt-chips">
            {suit === 'wet'
              ? (Object.keys(WET) as WetKey[]).map((k) => (
                  <button key={k} aria-pressed={wetKey === k} onClick={() => setWetKey(k)}>{k}</button>
                ))
              : (Object.keys(DRY) as DryKey[]).map((k) => (
                  <button key={k} aria-pressed={dryKey === k} onClick={() => setDryKey(k)}>{k}</button>
                ))}
            <button aria-pressed={fresh} onClick={() => setFresh((v) => !v)}>{fresh ? 'Fresh water' : 'Salt water'}</button>
          </div>

          <div className="lp-gt-result">
            <b>~{lb} lb</b>
            <span>({(lb / KG_TO_LB).toFixed(1)} kg) of lead to start with</span>
          </div>

          <details>
            <summary>Show the full list</summary>
            <table>
              <thead><tr><th>Body weight</th><th>You need</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.kg} className={Math.abs(r.kg - kg) < 2.5 ? 'me' : ''}>
                    <td>{r.kg} kg ({round(r.kg * KG_TO_LB)} lb)</td>
                    <td>~{r.lb} lb</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <p className="lp-gt-note">A starting point only. Do a buoyancy check at the surface with an almost empty tank, and adjust for your tank, undergarment and body.</p>
        </section>
        )}
      </div>
    </div>
  );
}
