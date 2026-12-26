import CurrentBlock from '@/components/CurrentBlock';
import TideBlock from '@/components/TideBlock';
import type { Current } from '@/lib/current';
import type { Tide } from '@/lib/tide';

// The tide and current cards of the app, filled with example numbers
const T = (h: number) => `2026-06-${String(12 + Math.floor(h / 24)).padStart(2, '0')}T${String(((h % 24) + 24) % 24).padStart(2, '0')}:00`;
const NOW = 9;
const level = (h: number) => 0.9 * Math.sin(((h - 5.5) / 12.4) * 2 * Math.PI) + 0.35 * Math.sin(((h - 3) / 24.8) * 2 * Math.PI);
const speed = (h: number) => Math.abs(Math.cos(((h - 5.5) / 12.4) * 2 * Math.PI)) * 1.5 + 0.1;

const tide: Tide = {
  height: level(NOW),
  pct: 97,
  trend: 'falling',
  range: 2.1,
  next: [
    { time: T(15), type: 'low', height: -1.1 },
    { time: T(21), type: 'high', height: 0.8 },
  ],
  events: [
    { time: T(15), type: 'low', height: -1.1 },
    { time: T(21), type: 'high', height: 0.8 },
  ],
  curve: Array.from({ length: 30 }, (_, i) => ({ time: T(i), h: level(i) })),
  now_index: NOW,
};
const series = Array.from({ length: 30 }, (_, i) => ({ time: T(i), kn: Number(speed(i).toFixed(2)), dir: level(i + 1) > level(i) ? 70 : 250 }));
const current: Current = {
  kn: 0.4,
  dir: 250,
  level: 0,
  trend: 'rising',
  series,
  now_index: NOW,
  peak: series[12],
  calm: [
    { from: T(8), to: T(10) },
    { from: T(14), to: T(16) },
  ],
};

export default function Conditions() {
  return (
    <div className="dv lp-cond">
      <div className="lp-cond-head">
        <b>Today at the reef</b>
        <span>Example</span>
      </div>
      <TideBlock tide={tide} units="metric" nowTime={T(NOW)} />
      <CurrentBlock current={current} nowTime={T(NOW)} />
    </div>
  );
}
