'use client';

import { useState } from 'react';
import Glyph from '@/components/Glyph';
import type { MapLook } from '@/lib/mapTheme';

export type Overlay = 'none' | 'rain' | 'wind' | 'current';
export type MapSettingsValue = {
  look: MapLook;
  fish: boolean;
  depth: boolean;
  view3d: boolean;
  overlay: Overlay;
  depthLines: boolean;
  windHour: number;
};

const HOURS = [0, 3, 6, 12, 24];

const LOOKS: { key: MapLook; label: string; land: string; water: string; line: string }[] = [
  { key: 'adventure', label: 'Adventure', land: '#b5da78', water: '#4fc3ea', line: '#3b2f3e' },
  { key: 'chart', label: 'Outdoor', land: '#e6eedb', water: '#8ecdea', line: '#ffffff' },
  { key: 'night', label: 'Night', land: '#153f37', water: '#17627f', line: '#8fd0c0' },
  { key: 'classic', label: 'Classic', land: '#f4f1ea', water: '#9ec7f0', line: '#c9c3b6' },
];

// the legend of the Adventure look
const LINES = [
  { label: 'Highway', color: '#ff9447', edge: true },
  { label: 'Trail', color: '#a3431a', edge: false },
  { label: 'Main road', color: '#ffc83d', edge: true },
  { label: 'Bike or MTB', color: '#6b3fb5', edge: false },
  { label: 'Street', color: '#ffffff', edge: true },
  { label: 'Ferry', color: '#0a5c86', edge: false },
];

const WEATHER: { key: Overlay; label: string; icon: string | null }[] = [
  { key: 'none', label: 'Off', icon: null },
  { key: 'rain', label: 'Rain', icon: 'rain' },
  { key: 'wind', label: 'Wind', icon: 'wind' },
  { key: 'current', label: 'Current', icon: 'wave' },
];

function Row({ icon, label, hint, on, onClick, disabled }: { icon: string; label: string; hint?: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} role="switch" aria-checked={on} className="flex min-h-12 w-full items-center gap-3 border-b border-gray-200 py-1.5 text-left text-[15px] disabled:opacity-50">
      <Glyph name={icon} size={21} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
      <span className={`dv-switch ${on ? 'on' : ''}`} aria-hidden="true" />
    </button>
  );
}

export default function MapSettings({
  value,
  onChange,
  showDepth,
}: {
  value: MapSettingsValue;
  onChange: (patch: Partial<MapSettingsValue>) => void;
  showDepth: boolean;
}) {
  const [open, setOpen] = useState(false);
  const active = (value.overlay !== 'none' ? 1 : 0) + (value.view3d ? 1 : 0) + (showDepth && value.depth ? 1 : 0) + (showDepth && value.depthLines ? 1 : 0);

  return (
    <>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="dv-mapbtn">
        <Glyph name="layers" size={21} />
        Layers{active > 0 ? ` (${active})` : ''}
      </button>

      {open && (
        <div className="dv-layers dv-pop" role="dialog" aria-label="Map layers">
          <div className="flex items-center justify-between">
            <h2 className="dv-title text-xl">Layers</h2>
            <button onClick={() => setOpen(false)} aria-label="Close layers" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-gray-100">
              <Glyph name="close" size={20} />
            </button>
          </div>

          <div className="mt-1 grid grid-cols-4 gap-1.5" role="group" aria-label="Look of the map">
            {LOOKS.map((l) => (
              <button key={l.key} onClick={() => onChange({ look: l.key })} aria-pressed={value.look === l.key} className="dv-look">
                <svg viewBox="0 0 80 48" aria-hidden="true">
                  <rect width="80" height="48" fill={l.water} />
                  <path d="M0 0H46C52 10 38 16 44 26S30 36 34 48H0Z" fill={l.land} stroke={l.line} strokeWidth="1.6" />
                  <path d="M60 14c5-3 11 0 10 5s-9 6-12 2 0-6 2-7Z" fill={l.land} stroke={l.line} strokeWidth="1.6" />
                </svg>
                {l.label}
              </button>
            ))}
          </div>

          {value.look === 'adventure' && (
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]" aria-label="What the lines mean">
              {LINES.map((l) => (
                <li key={l.label} className="flex items-center gap-2">
                  <svg viewBox="0 0 34 12" width="34" height="12" aria-hidden="true">
                    {l.edge && <path d="M2 6h30" stroke="#3b2f3e" strokeWidth="9" />}
                    <path d="M2 6h30" stroke={l.color} strokeWidth={l.edge ? 6 : 3.4} strokeDasharray={l.edge ? undefined : '7 4'} />
                  </svg>
                  {l.label}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 border-t border-gray-200">
            {showDepth && <Row icon="wave" label="Depth map" hint="Deeper water is darker" on={value.depth} onClick={() => onChange({ depth: !value.depth })} />}
            {showDepth && (
              <Row icon="contour" label="Depth lines" hint="Detailed in Canada and Europe when zoomed in, coarse elsewhere. Not for navigation" on={value.depthLines} onClick={() => onChange({ depthLines: !value.depthLines })} />
            )}
            <Row icon="mountain" label="3D terrain" on={value.view3d} onClick={() => onChange({ view3d: !value.view3d })} />
            <Row icon="fish" label="Swimming fish" hint={value.look === 'classic' ? 'Not in the classic look' : undefined} on={value.fish && value.look !== 'classic'} disabled={value.look === 'classic'} onClick={() => onChange({ fish: !value.fish })} />
          </div>

          <h3 className="mb-2 mt-4 text-[15px] font-bold">Weather and water</h3>
          <div className="dv-seg">
            {WEATHER.map((w) => (
              <button key={w.key} onClick={() => onChange({ overlay: w.key })} aria-pressed={value.overlay === w.key}>
                {w.icon && <Glyph name={w.icon} size={18} />}
                {w.label}
              </button>
            ))}
          </div>
          {(value.overlay === 'wind' || value.overlay === 'current') && (
            <>
              <div className="dv-seg mt-2" role="group" aria-label="Forecast time">
                {HOURS.map((h) => (
                  <button key={h} onClick={() => onChange({ windHour: h })} aria-pressed={value.windHour === h}>
                    {h === 0 ? 'Now' : `+${h} h`}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-gray-500">
                {value.overlay === 'current'
                  ? 'Arrows show where the water flows to, the number is knots (green calm, red very strong). Only over the sea and when zoomed in. A rough model, so check local tables.'
                  : 'Arrows point where the wind blows. Zoom in for a finer view.'}
              </p>
            </>
          )}
          {value.overlay === 'rain' && <p className="mt-2 text-xs text-gray-500">Latest rain radar. Light blue is drizzle, yellow and red is heavy rain. It covers land and coasts.</p>}
        </div>
      )}
    </>
  );
}
