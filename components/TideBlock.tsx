'use client';

import { fmtLen, hhmm, type Units } from '@/lib/weather';
import type { Tide, TideEvent } from '@/lib/tide';
import { liveMap, locale, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

const dayPart = (t: string) => t.slice(0, 10);

// "in 2 h 15 min"
function inText(from: string, to: string) {
  const f = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10), +from.slice(11, 13), +(from.slice(14, 16) || '0'));
  const t = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10), +to.slice(11, 13), +(to.slice(14, 16) || '0'));
  const min = Math.max(0, Math.round((t - f) / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? tr('in {m} min', { m }) : m === 0 ? tr('in {h} h', { h }) : tr('in {h} h {m} min', { h, m });
}

const when = (e: TideEvent, today: string) => `${dayPart(e.time) === today ? '' : dayPart(e.time) === nextDay(today) ? tr('tomorrow') + ' ' : `${e.time.slice(5, 10)} `}${hhmm(e.time)}`;
function nextDay(d: string) {
  const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + 86400000);
  return x.toISOString().slice(0, 10);
}

// what the tide means for each water sport
const TIPS: Record<string, string> = liveMap({
  diving: 'Divers: the calmest water is usually around the turn of the tide (slack), so plan your entry near a high or low.',
  snorkeling: 'Snorkelling: the water is usually calmest around the turn of the tide (slack), and often clearest near high water.',
  swimming: 'Swimmers: the pull of the water is usually weakest around the turn of the tide (slack).',
  paddling: 'Paddling: go with the tide, not against it, and check that you can still land at low water.',
  rowing: 'Rowing: go with the tide, not against it, and check that the ramp or dock still has water at low tide.',
  surfing: 'Surfing: many breaks only work at a certain water level, so ask locals which tide is best here.',
  sailing: 'Sailing: check the depth in harbours and channels at low water.',
  fishing: 'Fishing: many people fish the hours of moving water before and after high tide. Do not get cut off on rocks by the rising water.',
});

export default function TideBlock({ tide, units, nowTime, activity }: { tide: Tide; units: Units; nowTime: string; activity: string }) {
  useLang();
  const today = dayPart(nowTime);
  const trendText = tide.trend === 'rising' ? tr('⬆ Flood tide, water is rising') : tide.trend === 'falling' ? tr('⬇ Ebb tide, water is falling') : tr('〰 Slack water, the tide is turning');
  const small = tide.range < 0.3;

  // small curve of the next 24 hours
  const W = 300;
  const H = 70;
  const c = tide.curve;
  const lo = Math.min(...c.map((p) => p.h));
  const hi = Math.max(...c.map((p) => p.h));
  const span = hi - lo || 1;
  const x = (i: number) => (i / (c.length - 1)) * W;
  const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 14);
  const line = c.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.h).toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  const nx = x(tide.now_index);
  const ny = y(tide.height);

  return (
    <div className="mt-3 rounded-xl bg-gray-100 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] uppercase tracking-wide text-gray-500">{tr('Tide')}</div>
        <div className="text-xs font-semibold text-gray-900">{trendText}</div>
      </div>

      <div className="mt-1.5 flex items-center gap-3">
        <div>
          <div className="text-2xl font-bold leading-none text-gray-900">{small ? '–' : `${tide.pct}%`}</div>
          <div className="mt-0.5 text-[10px] text-gray-500">{small ? tr('small tides') : tr('tide level')}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="h-2 overflow-hidden rounded-full bg-gray-200" aria-hidden>
            <div className="h-full rounded-full bg-sky-500" style={{ width: `${small ? 50 : tide.pct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-gray-500">
            <span>{tr('low')}</span>
            <span>{tr('{fmtLen} vs. mean sea level', { fmtLen: fmtLen(tide.height, units) })}</span>
            <span>{tr('high')}</span>
          </div>
        </div>
      </div>

      {tide.next.length > 0 && (
        <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
          {tide.next.map((e) => (
            <li key={e.time} className="rounded-lg bg-gray-200 px-2 py-1.5 text-gray-900">
              <div className="font-semibold">
                {e.type === 'high' ? tr('▲ High') : tr('▼ Low')} {when(e, today)}
              </div>
              <div className="text-[11px] text-gray-900">
                {inText(nowTime, e.time)} · {fmtLen(e.height, units)}
              </div>
            </li>
          ))}
        </ul>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-[70px] w-full" role="img" aria-label={tr('Water level, 12 hours back to 36 hours ahead')}>
        <path d={area} fill="currentColor" className="text-sky-500/20" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" className="text-sky-600" vectorEffect="non-scaling-stroke" />
        <line x1={nx} x2={nx} y1="0" y2={H} stroke="currentColor" strokeDasharray="3 3" className="text-gray-400" vectorEffect="non-scaling-stroke" />
        <circle cx={nx} cy={ny} r="4" className="fill-sky-600" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <p className="text-[10px] leading-snug text-gray-500">
        {tr('Water level around now (12 h back, 36 h ahead). {TIPS} The tide turns about when the water level does; real currents can differ from this.', { TIPS: TIPS[activity] ?? '' })}
      </p>
    </div>
  );
}
