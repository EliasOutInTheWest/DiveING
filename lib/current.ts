// Ocean current maths: hourly speed (km/h) and direction -> now, graph series and calm windows for divers.
export type CurrentPoint = { time: string; kn: number; dir: number | null };
export type CurrentWindow = { from: string; to: string };
export type Current = {
  kn: number; // speed now, knots
  dir: number | null; // direction the water flows towards, degrees
  level: 0 | 1 | 2 | 3; // 0 calm, 1 moderate, 2 strong, 3 very strong
  trend: 'rising' | 'falling' | 'steady';
  series: CurrentPoint[]; // 6 h back to 42 h ahead
  now_index: number;
  peak: CurrentPoint | null; // strongest hour in the next 24 h
  calm: CurrentWindow[]; // next calm windows (<= 0.5 kn), up to 3
};

const KN = 0.539957; // km/h -> knots
export const CALM_KN = 0.5;
export const currentLevel = (kn: number): 0 | 1 | 2 | 3 => (kn < 0.5 ? 0 : kn < 1 ? 1 : kn < 2 ? 2 : 3);

export function computeCurrent(times: string[], speed: (number | null)[], dir: (number | null)[], nowLocal: string): Current | null {
  const nowHour = nowLocal.slice(0, 13);
  const i0 = times.findIndex((t) => t.slice(0, 13) >= nowHour);
  if (i0 < 0) return null;
  const from = Math.max(0, i0 - 6);
  const to = Math.min(times.length, i0 + 43);
  const series: CurrentPoint[] = [];
  for (let i = from; i < to; i++) {
    const v = speed[i];
    if (v === null || v === undefined) continue;
    series.push({ time: times[i], kn: v * KN, dir: dir[i] ?? null });
  }
  const nowIdx = series.findIndex((p) => p.time.slice(0, 13) >= nowHour);
  if (series.length < 12 || nowIdx < 0) return null;
  const now = series[nowIdx];
  const prev = series[Math.max(0, nowIdx - 1)];
  const nxt = series[Math.min(series.length - 1, nowIdx + 1)];
  const d = nxt.kn - prev.kn;
  const trend = Math.abs(d) < 0.05 ? 'steady' : d > 0 ? 'rising' : 'falling';
  const ahead = series.slice(nowIdx, nowIdx + 25);
  const peak = ahead.reduce<CurrentPoint | null>((b, p) => (!b || p.kn > b.kn ? p : b), null);
  // calm windows
  const calm: CurrentWindow[] = [];
  let startAt: string | null = null;
  let last = '';
  for (const p of series.slice(nowIdx)) {
    if (p.kn <= CALM_KN) {
      startAt ??= p.time;
      last = p.time;
    } else if (startAt) {
      calm.push({ from: startAt, to: last });
      startAt = null;
    }
  }
  if (startAt) calm.push({ from: startAt, to: last });
  return { kn: now.kn, dir: now.dir, level: currentLevel(now.kn), trend, series, now_index: nowIdx, peak, calm: calm.slice(0, 3) };
}
