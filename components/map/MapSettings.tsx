'use client';

import { useState } from 'react';

export type Overlay = 'none' | 'rain' | 'wind';
export type MapSettingsValue = {
  soft: boolean;
  fish: boolean;
  depth: boolean;
  view3d: boolean;
  overlay: Overlay;
  windHour: number;
};

const HOURS = [0, 3, 6, 12, 24];

function Row({ label, hint, on, onClick, disabled }: { label: string; hint?: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      role="switch"
      aria-checked={on}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs text-gray-800 hover:bg-gray-100 disabled:opacity-40"
    >
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-[10px] text-gray-500">{hint}</span>}
      </span>
      <span className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors ${on ? 'bg-sky-600' : 'bg-gray-300'}`}>
        <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

export default function MapSettings({
  value,
  onChange,
  showDepth,
  canMove,
  moveOn,
  onToggleMove,
}: {
  value: MapSettingsValue;
  onChange: (patch: Partial<MapSettingsValue>) => void;
  showDepth: boolean;
  canMove: boolean; // admins only
  moveOn: boolean;
  onToggleMove: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-end gap-2">
      {open && (
        <div className="w-64 rounded-2xl bg-white/95 p-2 shadow-lg backdrop-blur" role="dialog" aria-label="Map settings">
          <div className="px-2 pb-1 pt-0.5 text-[11px] font-bold uppercase tracking-wide text-gray-500">Map settings</div>
          <Row label="🧭 Adventure look" hint="Colours and the fish. Off = classic map" on={value.soft} onClick={() => onChange({ soft: !value.soft })} />
          <Row label="🐟 Swimming fish" hint="Only in the adventure look" on={value.fish && value.soft} disabled={!value.soft} onClick={() => onChange({ fish: !value.fish })} />
          {showDepth && <Row label="🌊 Depth map" on={value.depth} onClick={() => onChange({ depth: !value.depth })} />}
          <Row label="⛰ 3D terrain" on={value.view3d} onClick={() => onChange({ view3d: !value.view3d })} />

          <div className="mt-1 border-t border-gray-200 px-2 pt-2">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-gray-500">Weather on the map</div>
            <div className="flex gap-1">
              {([['none', 'Off'], ['rain', '🌧 Rain'], ['wind', '💨 Wind']] as [Overlay, string][]).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => onChange({ overlay: k })}
                  aria-pressed={value.overlay === k}
                  className={`flex-1 rounded-full px-2 py-1 text-xs font-semibold ${value.overlay === k ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {value.overlay === 'wind' && (
              <div className="mt-2">
                <div className="mb-1 text-[10px] text-gray-500">Forecast</div>
                <div className="flex gap-1">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      onClick={() => onChange({ windHour: h })}
                      aria-pressed={value.windHour === h}
                      className={`flex-1 rounded-full px-1 py-1 text-[11px] font-semibold ${value.windHour === h ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
                    >
                      {h === 0 ? 'Now' : `+${h}h`}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-gray-500">Arrows point where the wind blows. Zoom in for a finer view.</p>
              </div>
            )}
            {value.overlay === 'rain' && <p className="mt-1.5 text-[10px] text-gray-500">Latest rain radar. Light blue = drizzle, yellow/red = heavy rain. Radar covers land and coasts.</p>}
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {canMove && (
          <button
            onClick={onToggleMove}
            aria-pressed={moveOn}
            title="Unlock the pins, then drag them to a new place"
            className={`rounded-full px-3.5 py-2 text-xs font-bold shadow ${moveOn ? 'bg-orange-500 text-white' : 'bg-white text-gray-800 hover:bg-gray-100'}`}
          >
            {moveOn ? '✋ Move: ON (tap to lock)' : '✋ Move'}
          </button>
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Map settings"
          className={`rounded-full px-3.5 py-2 text-xs font-bold shadow ${open ? 'bg-sky-600 text-white' : 'bg-white text-gray-800 hover:bg-gray-100'}`}
        >
          ⚙ Settings
        </button>
      </div>
    </div>
  );
}
