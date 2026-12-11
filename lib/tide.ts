// Tide maths: turns an hourly sea-level series into "how full is the tide now" and the next highs / lows.
// Times are local strings like "2026-12-06T09:00" (the local time at the spot), levels are metres.

export type TideEvent = { time: string; type: 'high' | 'low'; height: number };
export type Tide = {
  height: number; // m above mean sea level right now
  pct: number; // 0 = lowest, 100 = highest water of the surrounding day
  trend: 'rising' | 'falling' | 'slack';
  range: number; // m between low and high water around now
  next: TideEvent[]; // the next highs / lows (up to 4)
  events: TideEvent[]; // all highs / lows from now on (up to 7 days)
  curve: { time: string; h: number }[]; // hourly levels, 12 h back to 36 h ahead (for the small chart)
  now_index: number; // index of "now" inside curve (fractional)
};

const pad = (n: number) => String(n).padStart(2, '0');

// "YYYY-MM-DDTHH:mm" -> hours since 1970 (treating the local time as UTC; only differences matter)
const toHours = (t: string) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), +t.slice(11, 13), +(t.slice(14, 16) || '0')) / 3600000;
function fromHours(h: number): string {
  const d = new Date(Math.round(h * 60) * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function computeTide(times: string[], levels: (number | null)[], nowLocal: string): Tide | null {
  if (!nowLocal || times.length < 6) return null;
  // hourly grid in hours; fill tiny gaps by interpolation, give up on big ones
  const t0 = toHours(times[0]);
  const n = times.length;
  const h: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const v = levels[i];
    if (typeof v === 'number' && Number.isFinite(v)) h[i] = v;
    else h[i] = NaN;
  }
  for (let i = 0; i < n; i++) {
    if (!Number.isNaN(h[i])) continue;
    let a = i - 1;
    let b = i + 1;
    while (a >= 0 && Number.isNaN(h[a])) a--;
    while (b < n && Number.isNaN(h[b])) b++;
    if (a < 0 || b >= n || b - a > 4) return null;
    h[i] = h[a] + ((h[b] - h[a]) * (i - a)) / (b - a);
  }

  const nowPos = toHours(nowLocal) - t0; // fractional index of "now"
  if (nowPos < 1 || nowPos > n - 2) return null;
  const at = (pos: number) => {
    const i = Math.floor(pos);
    const f = pos - i;
    return h[i] + (h[Math.min(i + 1, n - 1)] - h[i]) * f;
  };

  // highs and lows (parabola through three hourly points gives minute-level timing)
  let ext: (TideEvent & { pos: number })[] = [];
  for (let i = 1; i < n - 1; i++) {
    const a = h[i - 1];
    const b = h[i];
    const c = h[i + 1];
    const isHigh = b >= a && b > c;
    const isLow = b <= a && b < c;
    if (!isHigh && !isLow) continue;
    const den = a - 2 * b + c;
    const off = den === 0 ? 0 : (0.5 * (a - c)) / den;
    const o = Math.max(-0.5, Math.min(0.5, off));
    ext.push({ pos: i + o, time: fromHours(t0 + i + o), type: isHigh ? 'high' : 'low', height: b - 0.25 * (a - c) * o });
  }
  // keep strictly alternating highs / lows, ignore tiny wobbles (< 10 cm)
  const clean: typeof ext = [];
  for (const e of ext) {
    const last = clean[clean.length - 1];
    if (last && last.type === e.type) {
      if ((e.type === 'high' && e.height > last.height) || (e.type === 'low' && e.height < last.height)) clean[clean.length - 1] = e;
    } else if (last && Math.abs(last.height - e.height) < 0.1) {
      clean.pop();
    } else clean.push(e);
  }
  ext = clean;

  // how full is the tide: position between the lowest and highest water of the surrounding day
  const from = Math.max(0, Math.floor(nowPos - 13));
  const to = Math.min(n - 1, Math.ceil(nowPos + 13));
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = from; i <= to; i++) {
    lo = Math.min(lo, h[i]);
    hi = Math.max(hi, h[i]);
  }
  const range = hi - lo;
  const height = at(nowPos);
  const pct = range < 0.05 ? 50 : Math.round(Math.max(0, Math.min(100, ((height - lo) / range) * 100)));
  const slope = at(Math.min(nowPos + 1, n - 1.001)) - at(Math.max(nowPos - 1, 0));
  const trend: Tide['trend'] = Math.abs(slope) < 0.04 ? 'slack' : slope > 0 ? 'rising' : 'falling';

  const events = ext.filter((e) => e.pos > nowPos).map(({ time, type, height }) => ({ time, type, height }));

  const cStart = Math.max(0, Math.floor(nowPos) - 12);
  const cEnd = Math.min(n - 1, Math.floor(nowPos) + 36);
  const curve: Tide['curve'] = [];
  for (let i = cStart; i <= cEnd; i++) curve.push({ time: times[i], h: h[i] });

  return { height, pct, trend, range, next: events.slice(0, 4), events, curve, now_index: nowPos - cStart };
}
