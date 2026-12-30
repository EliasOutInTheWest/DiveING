'use client';

import { hhmm } from '@/lib/weather';
import { CALM_KN, type Current } from '@/lib/current';
import { dec, later, live, locale, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

const LEVELS = live([
  // color: the bars, text: the same colour light enough to read on the dark card
  { label: 'Calm', color: '#16a34a', text: '#5fdc8f' },
  { label: 'Moderate', color: '#ca8a04', text: '#f5c451' },
  { label: 'Strong', color: '#ea580c', text: '#ff9a62' },
  { label: 'Very strong', color: '#dc2626', text: '#ff8f8f' },
] as const, 'label');
// what each strength means for the sport: below 0.5 kn, below 1 kn, below 2 kn, more
const HINTS: Record<string, [string, string, string, string]> = {
  diving: [later('Little drift'), later('Plan your dive with the flow'), later('Experienced divers, drift dive'), later('Dangerous, usually not diveable')],
  snorkeling: [later('Little drift'), later('You will drift, stay close to shore'), later('Too strong for most snorkellers'), later('Dangerous, stay out of the water')],
  swimming: [later('Little drift'), later('You will drift, swim along the shore'), later('Faster than most people can swim'), later('Dangerous, stay out of the water')],
  paddling: [later('Little drift'), later('Start against the flow, come back with it'), later('Hard to paddle against, experienced only'), later('Dangerous for small boats')],
  rowing: [later('Little drift'), later('Start against the flow, come back with it'), later('Hard to row against, experienced only'), later('Dangerous for small boats')],
  surfing: [later('Little drift'), later('Watch your drift, pick a landmark'), later('Hard to hold your place, experienced only'), later('Dangerous, stay out of the water')],
  sailing: [later('Little drift'), later('Allow for the drift in your course'), later('Plan your trip around the flow'), later('Avoid narrow channels at this time')],
  fishing: [later('Little drift'), later('Use a bit more weight on the line'), later('Boats drift fast, keep clear of rocks'), later('Dangerous for small boats')],
};
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (d: number) => COMPASS[Math.round(d / 45) % 8];
const dayPart = (t: string) => t.slice(0, 10);
const weekday = (t: string) => new Date(`${dayPart(t)}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short' });
const label = (t: string, today: string) => `${dayPart(t) === today ? '' : weekday(t) + ' '}${hhmm(t)}`; // "14:00" or "Mon 05:00"

// Current graph (like the current / tide graphs in dive-computer apps): bars coloured by strength, arrows show where the water flows.
export default function CurrentBlock({ current, nowTime, activity }: { current: Current; nowTime: string; activity: string }) {
  useLang();
  const today = dayPart(nowTime);
  const lv = LEVELS[current.level];
  const s = current.series;
  const W = 320;
  const H = 96;
  const top = 14;
  const bottom = 16;
  const maxKn = Math.max(1.5, ...s.map((p) => p.kn));
  const bw = W / s.length;
  const y = (kn: number) => H - bottom - (kn / maxKn) * (H - top - bottom);
  const yCalm = y(CALM_KN);
  const trend = current.trend === 'rising' ? tr('↗ getting stronger') : current.trend === 'falling' ? tr('↘ getting weaker') : tr('→ steady');

  return (
    <div className="mt-3 rounded-xl bg-gray-100 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] uppercase tracking-wide text-gray-500">{tr('Current')}</div>
        <div className="text-xs font-semibold" style={{ color: lv.text }}>{lv.label} · {trend}</div>
      </div>

      <div className="mt-1.5 flex items-center gap-3">
        <div>
          <div className="text-2xl font-bold leading-none text-gray-900">{dec(current.kn)} <span className="text-sm font-semibold">{tr('kn')}</span></div>
          <div className="mt-0.5 text-[10px] text-gray-500">{(current.kn * 0.5144).toFixed(2)} m/s</div>
        </div>
        {current.dir !== null && (
          <div className="flex items-center gap-1.5">
            <svg viewBox="-12 -12 24 24" className="h-8 w-8" aria-hidden>
              <circle r="11" fill="none" stroke="#cbd5e1" />
              <g transform={`rotate(${current.dir})`}>
                <path d="M0,-9 L5,5 L0,2 L-5,5 Z" fill={lv.color} />
              </g>
            </svg>
            <div className="text-xs text-gray-900"><b>{tr('flows to {compass}', { compass: compass(current.dir) })}</b><div className="text-[10px] text-gray-500">{Math.round(current.dir)}°</div></div>
          </div>
        )}
        <div className="min-w-0 flex-1 text-right text-[11px] text-gray-600">{tr((HINTS[activity] ?? HINTS.swimming)[current.level])}</div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={tr('Current speed, 6 hours back to 42 hours ahead')}>
        <rect x="0" y={yCalm} width={W} height={H - bottom - yCalm} fill="#16a34a" opacity="0.1" />
        <line x1="0" x2={W} y1={yCalm} y2={yCalm} stroke="#16a34a" strokeDasharray="3 3" strokeWidth="1" opacity="0.6" />
        {s.map((p, i) => {
          const h = Math.max(1.5, H - bottom - y(p.kn));
          return <rect key={p.time} x={i * bw + 0.5} y={H - bottom - h} width={Math.max(1, bw - 1)} height={h} rx="1.5" fill={LEVELS[p.kn < 0.5 ? 0 : p.kn < 1 ? 1 : p.kn < 2 ? 2 : 3].color} opacity={i < current.now_index ? 0.4 : 0.9} />;
        })}
        {s.map((p, i) =>
          p.dir !== null && i % 3 === 0 ? (
            <g key={'a' + p.time} transform={`translate(${i * bw + bw / 2},${top - 5}) rotate(${p.dir})`}>
              <path d="M0,-4.5 L2.5,2.5 L0,1 L-2.5,2.5 Z" fill="#9fb8c2" />
            </g>
          ) : null
        )}
        <line x1={current.now_index * bw + bw / 2} x2={current.now_index * bw + bw / 2} y1={top} y2={H - bottom} stroke="#e8f4f1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        {s.map((p, i) => (Number(p.time.slice(11, 13)) % 6 === 0 && p.time.slice(14, 16) === '00' ? (
          <text key={'t' + p.time} x={i * bw + bw / 2} y={H - 4} textAnchor="middle" fontSize="8" fill="#a9c0c9">{p.time.slice(11, 13)}h</text>
        ) : null))}
      </svg>

      <ul className="mt-1.5 space-y-1 text-xs text-gray-900">
        {current.peak && (
          <li className="rounded-lg bg-gray-200 px-2 py-1.5">
            {trx('<1>Strongest in the next 24 h:</1> {kn} kn at {label}', [<b />], { kn: dec(current.peak.kn), label: label(current.peak.time, today) })}
          </li>
        )}
        <li className="rounded-lg bg-gray-200 px-2 py-1.5">
          <b>{tr('Calm windows (≤ {CALMKN} kn):', { CALMKN: CALM_KN })}</b>{' '}
          {current.calm.length === 0 ? tr('none in the next 42 h') : current.calm.map((w) => (w.from === w.to ? label(w.from, today) : `${label(w.from, today)}–${hhmm(w.to)}`)).join(' · ')}
        </li>
      </ul>
      <p className="mt-1.5 text-[10px] leading-snug text-gray-500">
        {tr('Surface current from an ocean model (about 8 km grid, includes tides and waves). Bars: green = calm, yellow = moderate, orange = strong, red = very strong; arrows show where the water flows to. Narrow channels, passes and headlands can be much stronger than this. Always check local tide / current tables and ask people who know the place. Not for navigation or dive planning.')}
      </p>
    </div>
  );
}
