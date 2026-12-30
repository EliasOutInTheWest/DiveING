'use client';

import { useState } from 'react';
import Glyph from '@/components/Glyph';
import type { MapLook } from '@/lib/mapTheme';
import { live, tr } from '@/lib/i18n';
import LangMenu from '@/components/i18n/LangMenu';
import { useLang } from '@/components/i18n/LangProvider';

export type Overlay = 'none' | 'rain' | 'wind' | 'current';
export type MapSettingsValue = {
  places: boolean; // courts, pools ... from OpenStreetMap
  look: MapLook;
  fish: boolean;
  depth: boolean;
  view3d: boolean;
  overlay: Overlay;
  depthLines: boolean;
  windHour: number;
};

const HOURS = [0, 3, 6, 12, 24];

const LOOKS: { key: MapLook; label: string; land: string; hill: string; water: string; shore: string; road: string }[] = live([
  { key: 'adventure', label: 'Adventure', land: '#2c6450', hill: '#4d8062', water: '#1b86a8', shore: '#c4eede', road: '#f3d795' },
  { key: 'cartoon', label: 'Cartoon', land: '#c9e58a', hill: '#a0cc6a', water: '#4fc3ea', shore: '#3b2f3e', road: '#ffc83d' },
  { key: 'classic', label: 'Classic', land: '#f4f1ea', hill: '#e3ead2', water: '#9ec7f0', shore: '#c9c3b6', road: '#ffffff' },
], 'label');

// the legend of our own maps
const LINES: Record<'adventure' | 'cartoon', { label: string; color: string; edge?: string; dash?: boolean }[]> = live({
  adventure: [
    { label: 'Highway', color: '#f7b85f', edge: '#07211f' },
    { label: 'Trail', color: '#ffd98a', dash: true },
    { label: 'Main road', color: '#f3d795', edge: '#07211f' },
    { label: 'Bike or MTB', color: '#d9b3ff', dash: true },
    { label: 'Street', color: '#8fb8a0', edge: '#07211f' },
    { label: 'Ferry', color: '#bdeaf7', dash: true },
  ],
  cartoon: [
    { label: 'Highway', color: '#ff9447', edge: '#3b2f3e' },
    { label: 'Trail', color: '#e0703a', dash: true },
    { label: 'Main road', color: '#ffc83d', edge: '#3b2f3e' },
    { label: 'Bike or MTB', color: '#a57be8', dash: true },
    { label: 'Street', color: '#ffffff', edge: '#3b2f3e' },
    { label: 'Ferry', color: '#4fb3dd', dash: true },
  ],
}, 'label');

const WEATHER: { key: Overlay; label: string; icon: string | null }[] = live([
  { key: 'none', label: 'Off', icon: null },
  { key: 'rain', label: 'Rain', icon: 'rain' },
  { key: 'wind', label: 'Wind', icon: 'wind' },
  { key: 'current', label: 'Current', icon: 'wave' },
], 'label');

function Row({ icon, label, hint, on, onClick, disabled }: { icon: string; label: string; hint?: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  useLang();
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      role="switch"
      aria-checked={on}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-gray-800 hover:bg-gray-100 disabled:opacity-50"
    >
      <Glyph name={icon} size={20} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-[11px] text-gray-600">{hint}</span>}
      </span>
      <span className={`dv-switch ${on ? 'on' : ''}`} aria-hidden="true" />
    </button>
  );
}

export default function MapSettings({
  value,
  onChange,
  showDepth,
  showCurrent,
}: {
  value: MapSettingsValue;
  onChange: (patch: Partial<MapSettingsValue>) => void;
  showDepth: boolean;
  showCurrent: boolean; // water currents: only when a water sport is chosen (or nothing)
}) {
  useLang();
  const [open, setOpen] = useState(false);
  const active = (value.overlay !== 'none' ? 1 : 0) + (value.view3d ? 1 : 0) + (showDepth && value.depth ? 1 : 0) + (showDepth && value.depthLines ? 1 : 0);

  return (
    <div className="flex flex-col items-end gap-2">
      {open && (
        <div className="dv-pop dv-setpanel w-[19rem] rounded-2xl bg-white/95 p-3 shadow-lg" role="dialog" aria-label={tr('Map settings')}>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={tr('Look of the map')}>
            {LOOKS.map((l) => (
              <button key={l.key} onClick={() => onChange({ look: l.key })} aria-pressed={value.look === l.key} className="dv-look">
                <svg viewBox="0 0 80 52" aria-hidden="true">
                  <rect width="80" height="52" fill={l.water} />
                  <path d="M0 0H46C54 10 38 17 45 27S31 38 35 52H0Z" fill={l.land} stroke={l.shore} strokeWidth="1.6" />
                  <path d="M0 6C12 2 30 6 28 16S10 26 0 24Z" fill={l.hill} />
                  <path d="M12 0C10 16 30 20 26 34S16 44 18 52" fill="none" stroke={l.road} strokeWidth="3" />
                  <path d="M60 14c5-3 11 0 10 5s-9 6-12 2 0-6 2-7Z" fill={l.land} stroke={l.shore} strokeWidth="1.6" />
                </svg>
                {l.label}
              </button>
            ))}
          </div>

          {value.look !== 'classic' && (
            <ul className="mx-1 mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-gray-700" aria-label={tr('What the lines mean')}>
              {LINES[value.look].map((l) => (
                <li key={l.label} className="flex items-center gap-2">
                  <svg viewBox="0 0 34 12" width="30" height="11" aria-hidden="true">
                    {l.edge && <path d="M2 6h30" stroke={l.edge} strokeWidth="10" strokeLinecap="round" />}
                    <path d="M2 6h30" stroke={l.color} strokeWidth={l.edge ? 6 : 4} strokeDasharray={l.dash ? '7 4' : undefined} strokeLinecap={l.edge ? 'round' : undefined} />
                  </svg>
                  {l.label}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-2 border-t border-gray-200 pt-1.5">
            {value.look !== 'classic' && <Row icon="fish" label={tr('Swimming fish')} on={value.fish} onClick={() => onChange({ fish: !value.fish })} />}
            {showDepth && <Row icon="wave" label={tr('Depth map')} on={value.depth} onClick={() => onChange({ depth: !value.depth })} />}
            {showDepth && <Row icon="contour" label={tr('Depth lines')} hint={tr('Worldwide, most exact near the coasts of Canada, the US and Europe. Not for navigation')} on={value.depthLines} onClick={() => onChange({ depthLines: !value.depthLines })} />}
            <Row icon="tennis" label={tr('Courts and places')} hint={tr('Tennis, volleyball, pools, campsites and more from OpenStreetMap')} on={value.places} onClick={() => onChange({ places: !value.places })} />
            <Row icon="mountain" label={tr('3D terrain')} on={value.view3d} onClick={() => onChange({ view3d: !value.view3d })} />
          </div>

          <div className="mt-1.5 border-t border-gray-200 px-1 pt-2.5">
            <div className="mb-1.5 text-sm font-semibold text-gray-800">{tr('Weather on the map')}</div>
            <div className={`grid gap-1 ${showCurrent ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {WEATHER.filter((w) => w.key !== 'current' || showCurrent).map((w) => (
                <button
                  key={w.key}
                  onClick={() => onChange({ overlay: w.key })}
                  aria-pressed={value.overlay === w.key}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold ${value.overlay === w.key ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
                >
                  {w.icon && <Glyph name={w.icon} size={18} />}
                  {w.label}
                </button>
              ))}
            </div>
            {(value.overlay === 'wind' || value.overlay === 'current') && (
              <div className="mt-2">
                <div className="mb-1 text-xs text-gray-600">{tr('Forecast')}</div>
                <div className="flex gap-1">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      onClick={() => onChange({ windHour: h })}
                      aria-pressed={value.windHour === h}
                      className={`min-h-9 flex-1 rounded-full px-1 text-xs font-semibold ${value.windHour === h ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
                    >
                      {h === 0 ? tr('Now') : `+${h}h`}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-gray-600">
                  {value.overlay === 'current'
                    ? tr('Arrows show where the water flows to, number = knots (green calm, red very strong). Only over sea, zoom in to level 6 or more. Rough model, check local tables.')
                    : tr('Arrows point where the wind blows. Zoom in for a finer view.')}
                </p>
              </div>
            )}
            {value.overlay === 'rain' && <p className="mt-1.5 text-[11px] text-gray-600">{tr('Latest rain radar. Light blue = drizzle, yellow/red = heavy rain. Radar covers land and coasts.')}</p>}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-gray-200 px-1 pt-2.5">
            <span className="text-sm font-semibold text-gray-800">{tr('Language')}</span>
            <LangMenu />
          </div>
        </div>
      )}

      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`dv-tool shadow ${open ? 'bg-sky-600 text-white' : 'bg-white text-gray-800 hover:bg-gray-100'}`}>
        <Glyph name={open ? 'close' : 'layers'} size={18} width={2.2} />
        {open ? tr('Close') : tr('Settings{x}', { x: active > 0 ? ` (${active})` : '' })}
      </button>
    </div>
  );
}
