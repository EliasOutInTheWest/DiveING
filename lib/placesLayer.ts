import type maplibregl from 'maplibre-gl';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { GLYPHS } from '@/lib/glyphs';
import { loadCopy, saveCopy } from '@/lib/offline';
import { askOverpass, tileX, tileY, type Place } from '@/lib/osmPlaces';

// Shows courts, fields, pools ... from OpenStreetMap as small round signs, for the part of the map you look at.
// The signs are drawn by the map itself, so hundreds of them stay smooth and never cover each other.

const SRC = 'dv-places';
const LAYER = 'dv-places-sign';
const VERSION = 2; // count up when lib/osmPlaces.ts sorts places in another way, then saved squares are loaded again
const KEEP = 7 * 24 * 3600 * 1000; // a loaded square is kept on the device for a week
const MAX_SQUARES = 12; // at once on the screen
export const PLACES_FROM = 10; // zoom, when you chose activities
export const PLACES_FROM_ALL = 13.5; // zoom, when everything is shown

export type PlacesState = 'idle' | 'zoom' | 'loading' | 'error';
export type PlacesOptions = {
  activities: () => string[]; // the choice of the user, empty = all
  own: () => { lng: number; lat: number; activity: string }[]; // our own spots, so nothing is shown twice
  onState: (s: PlacesState, count: number) => void;
};

const squares = new Map<string, Place[]>(); // loaded in this visit, also when the map is closed and opened again

function sign(activity: string, scale: number): ImageData | null {
  const size = 30 * scale;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(scale, scale);
  g.beginPath();
  g.arc(15, 15, 14, 0, 7);
  g.fillStyle = '#ffffff';
  g.fill();
  g.beginPath();
  g.arc(15, 15, 12, 0, 7);
  g.fillStyle = activityOf(activity).color;
  g.fill();
  g.translate(6.6, 6.6);
  g.scale(0.7, 0.7);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.3;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(GLYPHS[activity] ?? ''));
  return g.getImageData(0, 0, size, size);
}

async function square(key: string, stop: AbortSignal): Promise<Place[]> {
  const ready = squares.get(key);
  if (ready) return ready;
  const copy = await loadCopy<Place[]>(`places${VERSION}:${key}`).catch(() => null);
  if (copy && Date.now() - copy.savedAt < KEEP) {
    squares.set(key, copy.value);
    return copy.value;
  }
  const [x, y] = key.split('/').map(Number);
  let list: Place[] | null = null;
  try {
    const res = await fetch(`/api/places/${key}?v=${VERSION}`, { signal: stop });
    if (res.ok) list = ((await res.json()) as { places: Place[] }).places;
  } catch (e) {
    if (stop.aborted) throw e;
  }
  if (!list) {
    try {
      list = await askOverpass(x, y, stop, 20000);
    } catch (e) {
      if (!stop.aborted && copy) return copy.value; // old, but better than nothing
      throw e;
    }
  }
  squares.set(key, list);
  void saveCopy(`places${VERSION}:${key}`, list);
  return list;
}

export function startPlaces(map: maplibregl.Map, opt: PlacesOptions) {
  const scale = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
  for (const a of ACTIVITIES) {
    const id = `dv-pl-${a.value}`;
    const img = map.hasImage(id) ? null : sign(a.value, scale);
    if (img) map.addImage(id, img, { pixelRatio: scale });
  }
  if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: 'Places: © OpenStreetMap contributors' });
  if (!map.getLayer(LAYER)) {
    const words = !!map.getStyle().glyphs;
    map.addLayer({
      id: LAYER,
      type: 'symbol',
      source: SRC,
      layout: {
        'icon-image': ['concat', 'dv-pl-', ['get', 'a']],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.72, 13, 0.92, 16, 1.1],
        'icon-padding': 1,
        'symbol-sort-key': ['get', 'o'],
        ...(words
          ? {
              'text-field': ['step', ['zoom'], '', 13.5, ['get', 'n']],
              'text-font': ['Noto Sans Regular'],
              'text-size': 11.5,
              'text-offset': [0, 1.35],
              'text-anchor': 'top',
              'text-optional': true,
              'text-max-width': 8,
            }
          : {}),
      } as never,
      paint: words ? { 'text-color': '#0b2a3c', 'text-halo-color': 'rgba(255,255,255,0.95)', 'text-halo-width': 1.7 } : {},
    });
  }

  let stop = new AbortController();
  let timer = 0;
  let round = 0;
  const failed = new Map<string, number>(); // squares that got no answer: try again after a minute

  function view(): string[] {
    const chosen = opt.activities();
    if (map.getZoom() < (chosen.length ? PLACES_FROM : PLACES_FROM_ALL)) return [];
    const b = map.getBounds();
    const [x0, x1, y0, y1] = [tileX(b.getWest()), tileX(b.getEast()), tileY(b.getNorth()), tileY(b.getSouth())];
    const c = map.getCenter();
    const [cx, cy] = [tileX(c.lng), tileY(c.lat)];
    const all: [number, number][] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) all.push([x, y]);
    return all
      .sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))
      .slice(0, MAX_SQUARES)
      .map(([x, y]) => `${x}/${y}`);
  }

  function draw(keys: string[]): number {
    const chosen = opt.activities();
    const own = opt.own();
    const list = keys.flatMap((k) => squares.get(k) ?? []).filter((p) => chosen.length === 0 || chosen.includes(p.a));
    // our own spots win
    const cell = (x: number, y: number, a: string) => `${a}:${Math.round(x / 0.002)}:${Math.round(y / 0.0014)}`;
    const taken = new Set<string>();
    own.forEach((s) => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) taken.add(cell(s.lng + i * 0.001, s.lat + j * 0.0007, s.activity));
    });
    const shown = list.filter((p) => !taken.has(cell(p.x, p.y, p.a)));
    (map.getSource(SRC) as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: shown.map((p) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [p.x, p.y] },
        // o: who is drawn first when two signs would cover each other
        properties: { a: p.a, n: p.n ?? '', o: (p.n ? 0 : 10) - Math.min(p.c, 9), p: JSON.stringify(p) },
      })),
    });
    return shown.length;
  }

  async function update() {
    const mine = ++round;
    stop.abort();
    stop = new AbortController();
    const signal = stop.signal;
    const keys = view();
    const count = draw(keys);
    if (keys.length === 0) {
      opt.onState(opt.activities().length ? 'zoom' : 'idle', 0);
      return;
    }
    const todo = keys.filter((k) => !squares.has(k) && Date.now() - (failed.get(k) ?? 0) > 60_000);
    const broken = () => keys.some((k) => !squares.has(k) && failed.has(k));
    if (todo.length === 0) {
      opt.onState(broken() ? 'error' : 'idle', count);
      return;
    }
    opt.onState('loading', count);
    const work = async () => {
      for (let k = todo.shift(); k && !signal.aborted; k = todo.shift()) {
        try {
          await square(k, signal);
          failed.delete(k);
          if (mine === round) draw(keys);
        } catch {
          if (!signal.aborted) failed.set(k, Date.now());
        }
      }
    };
    await Promise.all([work(), work()]); // two at a time, the servers are free of charge
    if (mine === round) opt.onState(broken() ? 'error' : 'idle', draw(keys));
  }

  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, 350);
  };
  map.on('moveend', later);
  const over = () => (map.getCanvas().style.cursor = 'pointer');
  const out = () => (map.getCanvas().style.cursor = '');
  map.on('mouseenter', LAYER, over);
  map.on('mouseleave', LAYER, out);
  void update();

  return {
    update: later,
    stop() {
      window.clearTimeout(timer);
      stop.abort();
      round++;
      map.off('moveend', later);
      map.off('mouseenter', LAYER, over);
      map.off('mouseleave', LAYER, out);
      try {
        if (map.getLayer(LAYER)) map.removeLayer(LAYER);
        if (map.getSource(SRC)) map.removeSource(SRC);
      } catch {
        // the map is already gone
      }
      opt.onState('idle', 0);
    },
  };
}

// the place under the finger or mouse, if there is one
export function placeAt(map: maplibregl.Map, point: { x: number; y: number }): Place | null {
  if (!map.getLayer(LAYER)) return null;
  const r = 8;
  const hit = map.queryRenderedFeatures([[point.x - r, point.y - r], [point.x + r, point.y + r]], { layers: [LAYER] })[0];
  if (!hit) return null;
  try {
    return JSON.parse(String(hit.properties.p)) as Place;
  } catch {
    return null;
  }
}
