'use client';

import Glyph from '@/components/Glyph';
import WeatherCard from '@/components/WeatherCard';
import { SportStage } from '@/components/landing/Sports';
import { activityOf, deepColor } from '@/lib/activities';
import type { Place } from '@/lib/osmPlaces';

const SURFACE: Record<string, string> = {
  clay: 'Clay', grass: 'Grass', artificial_turf: 'Artificial grass', hard: 'Hard court', acrylic: 'Acrylic hard court', asphalt: 'Asphalt', concrete: 'Concrete', sand: 'Sand', tartan: 'Rubber', fine_gravel: 'Fine gravel', gravel: 'Gravel', dirt: 'Dirt', wood: 'Wood', plastic: 'Plastic', carpet: 'Carpet',
};
const nice = (v: string) => v.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

// a court that is only for pickleball belongs to tennis, but it should say what it is
const spotName = (p: Place) => (p.t.pickle === 'only' ? 'Pickleball court' : activityOf(p.a).spot);

export function placeTitle(p: Place): string {
  const spot = spotName(p);
  return p.n ?? (p.c > 1 ? `${p.c} ${spot.toLowerCase()}s` : spot);
}

// A court, field, pool ... from OpenStreetMap that is not a spot of our own yet
export default function PlacePanel({ place, canAdd, onAdd, onClose }: { place: Place; canAdd: boolean; onAdd: () => void; onClose: () => void }) {
  const a = activityOf(place.a);
  const t = place.t;
  const facts: [string, string][] = [];
  if (place.c > 1) facts.push([/court$/i.test(a.spot) ? 'Courts' : /field$/i.test(a.spot) ? 'Fields' : 'Places', String(place.c)]);
  if (t.pickle === 'yes') facts.push(['Pickleball', 'Yes, tennis and pickleball']);
  if (t.holes) facts.push(['Holes', t.holes]);
  if (t.surface) facts.push(['Surface', SURFACE[t.surface] ?? nice(t.surface)]);
  if (t.beach && place.a === 'volleyball') facts.push(['Type', 'Beach volleyball']);
  if (t.lit) facts.push(['Lights at night', t.lit === 'no' ? 'No' : 'Yes']);
  if (t.covered) facts.push(['Indoor', 'Yes']);
  if (t.access && t.access !== 'yes') facts.push(['Who can use it', /customers|members/.test(t.access) ? 'Customers or members' : nice(t.access)]);
  if (t.fee) facts.push(['Fee', t.fee === 'yes' ? 'Yes' : t.fee === 'no' ? 'Free' : t.fee]);
  if (t.hours) facts.push(['Open', t.hours]);
  if (t.ele) facts.push(['Elevation', `${Math.round(Number(t.ele))} m`]);

  return (
    <aside className="absolute left-0 top-0 z-20 h-full w-full overflow-y-auto bg-white p-5 pb-28 text-gray-900 shadow-xl sm:w-96">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold text-white" style={{ backgroundColor: deepColor(a.color) }}>
            <Glyph name={a.value} size={16} />
            {spotName(place)}
          </span>
          <h2 className="dv-title mt-3 text-[1.7rem]">{placeTitle(place)}</h2>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100">
          ×
        </button>
      </div>

      <SportStage value={a.value} small className="mt-4" />

      <a href={`https://www.google.com/maps/dir/?api=1&destination=${place.y},${place.x}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700">
        <Glyph name="route" size={18} />
        Directions
      </a>

      {t.text && <p className="mt-4 whitespace-pre-wrap break-words text-sm">{t.text}</p>}
      {facts.length > 0 && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-gray-600">{k}</dt>
              <dd className="break-words font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {t.web && (
        <a href={t.web} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 block break-all text-sm text-sky-700 underline">
          {t.web.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
        </a>
      )}

      {canAdd && (
        <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
          <p className="font-semibold">Know this place?</p>
          <p className="mt-1 text-gray-600">Add it to DiveING. Then everyone can write reviews and post pictures of it.</p>
          <button type="button" onClick={onAdd} className="mt-3 rounded-full border border-sky-600 px-4 py-2 font-semibold text-sky-700 hover:bg-sky-50">
            Add this place
          </button>
        </div>
      )}

      <div className="mt-5">
        <WeatherCard lat={place.y} lng={place.x} activity={place.a} pool={!!t.pool} />
      </div>

      <p className="mt-5 text-xs text-gray-500">
        From{' '}
        <a href={`https://www.openstreetmap.org/${place.id}`} target="_blank" rel="noreferrer" className="underline">
          OpenStreetMap
        </a>
        . Details can be missing or out of date.
      </p>
    </aside>
  );
}
