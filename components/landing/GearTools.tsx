'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { SportStage } from '@/components/landing/Sports';
import { ACTIVITIES, activityOf, cleanActivities, deepColor, readStoredActivities } from '@/lib/activities';
import { PACKING } from '@/lib/packing';
import { supabase } from '@/lib/supabase';
import { currentLang, dec, live, lower, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

type Suit = 'wet' | 'dry';
const KG_TO_LB = 2.20462;

// Starting weights (lb) as a share of body weight, salt water, with a normal aluminium tank.
// Fresh water needs about 2.5 % of body weight less.
const WET = { '3 mm': 0.06, '5 mm': 0.08, '7 mm': 0.1 } as const;
const DRY = { Neoprene: 0.22, 'Trilaminate / other': 0.19 } as const;
type WetKey = keyof typeof WET;
type DryKey = keyof typeof DRY;

const LISTS: Record<Suit, string[]> = live({
  wet: ['Wetsuit (right thickness)', 'Hood, gloves and boots', 'Mask, snorkel and fins', 'BCD and regulator', 'Dive computer or gauges', 'Weights and weight belt', 'Cutting tool and surface marker (SMB)', 'Defog, spare mask strap and O-rings', 'Towel, warm clothes, water and a snack', 'Certification card and logbook'],
  dry: ['Drysuit (check seals and zip)', 'Undergarment / thermals', 'Hood, dry gloves and boots / socks', 'Mask, snorkel and fins', 'BCD and regulator + drysuit inflator hose', 'Dive computer or gauges', 'Weights (more than a wetsuit, check buoyancy)', 'Cutting tool and surface marker (SMB)', 'Zip wax, spare seals and repair kit', 'Towel, warm clothes, water and a snack', 'Certification card and logbook'],
}, 'wet', 'dry');

const FAVOURITES_KEY = 'dv-pack-favourites';
const round = (n: number) => Math.round(n);

// A packing list for every sport. Divers can choose the suit and get a guide for the weights.
// Visitors can star their sports and see only those. The stars stay in this browser; until somebody sets them,
// the favourite activities of the profile are used. They never change the filter of the map.
export default function GearTools() {
  useLang();
  const [stars, setStars] = useState<string[] | null>(null); // null = never set here
  const [activities, setActivities] = useState<string[]>([]); // "My activities" of the profile or of a guest
  const [view, setView] = useState<'mine' | 'all' | null>(null); // null = mine when there are favourites
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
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
      const fav = localStorage.getItem(FAVOURITES_KEY);
      if (fav) {
        setStars(cleanActivities(JSON.parse(fav)));
        return;
      }
    } catch {}
    let gone = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user?.id;
      const list = id ? cleanActivities((await supabase.from('profiles').select('activities').eq('id', id).maybeSingle()).data?.activities) : readStoredActivities();
      if (!gone) setActivities(list);
    })().catch(() => {});
    return () => {
      gone = true;
    };
  }, []);

  const mine = stars ?? activities;
  const onlyMine = !editing && mine.length > 0 && view !== 'all';
  const sport = picked ?? mine[0] ?? 'diving';
  const shown = onlyMine ? ACTIVITIES.filter((x) => mine.includes(x.value)) : ACTIVITIES;

  function star(value: string) {
    const next = cleanActivities(mine.includes(value) ? mine.filter((v) => v !== value) : [...mine, value]);
    setPicked(sport); // the open list stays open
    setStars(next);
    try {
      localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
    } catch {}
  }
  function showMine() {
    setView('mine');
    if (mine.length === 0) setEditing(true);
    else if (!mine.includes(sport)) setPicked(mine[0]);
  }
  function stopEditing() {
    setEditing(false);
    setView('mine');
    if (mine.length > 0 && !mine.includes(sport)) setPicked(mine[0]);
  }
  function tick(k: string) {
    setDone((d) => {
      const n = { ...d, [k]: !d[k] };
      try {
        localStorage.setItem('dv-checklist', JSON.stringify(n));
      } catch {}
      return n;
    });
  }

  const pounds = currentLang() === 'en';
  const share = suit === 'wet' ? WET[wetKey] : DRY[dryKey];
  const lbBody = kg * KG_TO_LB;
  const lb = Math.max(0, round(lbBody * (share - (fresh ? 0.025 : 0))));
  const diving = sport === 'diving';
  const a = activityOf(sport);
  const list = diving ? suit : sport; // the ticks are remembered per list
  const items = diving ? LISTS[suit] : (PACKING[sport]?.items ?? []);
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
    <div className="lp-gt" data-stage="">
      <div className="lp-gt-top">
        {editing ? (
          <p>{tr('Tap your sports. Only these show up here next time.')}</p>
        ) : (
          <div className="lp-gt-tabs" role="group" aria-label={tr('Which sports to show')}>
            <button type="button" aria-pressed={onlyMine} className={onlyMine ? 'on' : ''} onClick={showMine}>
              {tr('Favourites{x}', { x: mine.length > 0 ? ` (${mine.length})` : '' })}
            </button>
            <button type="button" aria-pressed={!onlyMine} className={onlyMine ? '' : 'on'} onClick={() => setView('all')}>
              {tr('All sports')}
            </button>
          </div>
        )}
        <button type="button" className="lp-gt-set" onClick={() => (editing ? stopEditing() : setEditing(true))}>
          {!editing && <Star on={mine.length > 0} />}
          {editing ? tr('Done') : mine.length > 0 ? tr('Edit favourites') : tr('Set favourites')}
        </button>
      </div>

      <div className={`lp-gt-sports${onlyMine ? ' is-mine' : ''}${editing ? ' is-edit' : ''}`} role="group" aria-label={editing ? tr('Choose your favourites') : tr('Choose your sport')}>
        {shown.map((x) => {
          const fav = mine.includes(x.value);
          return (
            <button
              key={x.value}
              type="button"
              aria-pressed={editing ? fav : sport === x.value}
              aria-label={x.label}
              title={x.label}
              onClick={() => (editing ? star(x.value) : setPicked(x.value))}
              style={{ '--c': x.color, '--d': deepColor(x.color) } as CSSProperties}
            >
              <Glyph name={x.value} size={21} width={2.1} />
              {(editing || onlyMine) && <span>{x.value === 'tennis' ? tr('Tennis') : x.label}</span>}
              {editing && <Star on={fav} />}
            </button>
          );
        })}
      </div>

      <div className="lp-gt-grid">
        <section className="lp-gt-box" aria-label={tr('Checklist')}>
          <h3>
            <b className="lp-gt-title">
              {tr('{label}: packing list', { label: a.label })}
              <button type="button" aria-pressed={mine.includes(sport)} aria-label={tr('{label} is a favourite', { label: a.label })} title={mine.includes(sport) ? tr('Remove from favourites') : tr('Add to favourites')} onClick={() => star(sport)}>
                <Star on={mine.includes(sport)} />
              </button>
            </b>
            <span>
              {count > 0 && (
                <button type="button" onClick={clear}>
                  {tr('Clear')}
                </button>
              )}
              {count}/{items.length}
            </span>
          </h3>
          <i className="lp-gt-bar" aria-hidden="true">
            <b style={{ transform: `scaleX(${count / Math.max(1, items.length)})` }} />
          </i>
          {diving && (
            <div className="lp-gt-tabs" role="group" aria-label={tr('Your suit')}>
              {([['wet', tr('Wetsuit')], ['dry', tr('Drysuit')]] as [Suit, string][]).map(([k, label]) => (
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
          <section className="lp-gt-box" aria-label={tr('Good to know')}>
            <SportStage value={sport} className="mb-[18px]" />
            <h3>{tr('Before you go')}</h3>
            <ul className="lp-gt-tips">
              {(PACKING[sport]?.tips ?? []).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <Link href={`/map?activity=${sport}`} className="lp-btn lp-btn-light">
              {tr('Show {label} on the map', { label: lower(a.label) })}
            </Link>
          </section>
        )}
        {diving && (
        <section className="lp-gt-box" aria-label={tr('Weight calculator')}>
          <h3>{tr('Weight calculator')}</h3>
          <label className="lp-gt-field">
            {tr('Your body weight')}
            <span className="lp-gt-kg">
              <input type="number" min={30} max={160} value={kg} onChange={(e) => setKg(Math.max(0, Math.min(200, Number(e.target.value) || 0)))} />{' '}{trx('kg<1>({lbBody} lb)</1>', [<em />], { lbBody: round(lbBody) })}
            </span>
          </label>
          <input type="range" min={40} max={130} step={1} value={Math.max(40, Math.min(130, kg))} onChange={(e) => setKg(Number(e.target.value))} aria-label={tr('Body weight')} />

          <div className="lp-gt-chips">
            {suit === 'wet'
              ? (Object.keys(WET) as WetKey[]).map((k) => (
                  <button key={k} aria-pressed={wetKey === k} onClick={() => setWetKey(k)}>{k}</button>
                ))
              : (Object.keys(DRY) as DryKey[]).map((k) => (
                  <button key={k} aria-pressed={dryKey === k} onClick={() => setDryKey(k)}>{k === 'Neoprene' ? tr('Neoprene') : tr('Trilaminate / other')}</button>
                ))}
            <button aria-pressed={fresh} onClick={() => setFresh((v) => !v)}>{fresh ? tr('Fresh water') : tr('Salt water')}</button>
          </div>

          <div className="lp-gt-result">
            {/* English readers count in pounds, everybody else in kilograms */}
            <b>~{pounds ? tr('{n} lb', { n: lb }) : tr('{n} kg', { n: dec(lb / KG_TO_LB) })}</b>
            <span>{tr('({weight}) of lead to start with', { weight: pounds ? tr('{n} kg', { n: dec(lb / KG_TO_LB) }) : tr('{n} lb', { n: lb }) })}</span>
          </div>

          <details>
            <summary>{tr('Show the full list')}</summary>
            <table>
              <thead><tr><th>{tr('Body weight')}</th><th>{tr('You need')}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.kg} className={Math.abs(r.kg - kg) < 2.5 ? 'me' : ''}>
                    <td>{tr('{kg} kg ({kg2} lb)', { kg: r.kg, kg2: round(r.kg * KG_TO_LB) })}</td>
                    <td>{tr('~{lb} lb', { lb: r.lb })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <p className="lp-gt-note">{tr('A starting point only. Do a buoyancy check at the surface with an almost empty tank, and adjust for your tank, undergarment and body.')}</p>
        </section>
        )}
      </div>
    </div>
  );
}

function Star({ on }: { on: boolean }) {
  useLang();
  return (
    <svg className="lp-gt-star" data-on={on} viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
      <path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9L12 3Z" />
    </svg>
  );
}
