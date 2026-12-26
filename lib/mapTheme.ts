import type maplibregl from 'maplibre-gl';
import { addAdventure, CARTOON, INK, removeAdventure } from '@/lib/adventureLook';

// ---------------------------------------------------------------
// The looks of the map. Only layers that belong to the basemap are touched and
// their original colours are remembered, so "classic" brings them back exactly.
//   adventure = cartoon map with every street, trails and useful places (default, see lib/adventureLook.ts)
//   chart   = "Outdoor": calm greens, clear blue water, shaded mountains
//   night   = dark green land and deep blue sea
//   classic = the basemap as it comes
// ---------------------------------------------------------------
export type MapLook = 'adventure' | 'chart' | 'night' | 'classic';

type Palette = Record<
  | 'land' | 'water' | 'waterLine' | 'park' | 'wood' | 'sand' | 'ice' | 'building' | 'built' | 'aero' | 'roadMajor' | 'roadMain' | 'road' | 'casing' | 'path' | 'rail' | 'boundary' | 'text' | 'textWater' | 'halo' | 'haloWater',
  string
>;

const PALETTES: Record<'adventure' | 'chart' | 'night', Palette> = {
  adventure: {
    land: '#d9ec9f',
    water: '#4fc3ea',
    waterLine: '#38b0dd',
    park: '#a8dc7a',
    wood: '#8fcf6c',
    sand: '#ffe6a3',
    ice: '#ffffff',
    building: '#ffd9a8',
    built: '#fbe9c4',
    aero: '#e9ddf0',
    roadMajor: '#ff9447',
    roadMain: '#ffe07a',
    road: '#ffffff',
    casing: '#6d5a55',
    path: '#a3431a',
    rail: INK,
    boundary: '#8a4fd1',
    text: INK,
    textWater: '#0b4f73',
    halo: '#fffdf2',
    haloWater: 'rgba(214,245,255,0.95)',
  },
  chart: {
    land: '#edf1e4',
    water: '#8ecdea',
    waterLine: '#6fbbe0',
    park: '#d3e7bd',
    wood: '#bfdca8',
    sand: '#f6ecd0',
    ice: '#ffffff',
    building: '#dcdfd3',
    built: '#e7e9df',
    aero: '#e1e5e0',
    roadMajor: '#f7a64a',
    roadMain: '#ffffff',
    road: '#ffffff',
    casing: '#cbd0c2',
    path: '#b08b5b',
    rail: '#b3b8ae',
    boundary: '#7b8f95',
    text: '#17343c',
    textWater: '#1c5f80',
    halo: 'rgba(255,255,255,0.92)',
    haloWater: 'rgba(196,230,245,0.8)',
  },
  night: {
    land: '#153f37',
    water: '#17627f',
    waterLine: '#2399bd',
    park: '#1b5242',
    wood: '#12463a',
    sand: '#2d5b50',
    ice: '#7fa9a4',
    building: '#1f5247',
    built: '#184a40',
    aero: '#1d4a47',
    roadMajor: '#f4b266',
    roadMain: '#5aa592',
    road: '#33705f',
    casing: '#0d2b27',
    path: '#3d7867',
    rail: '#2c5a50',
    boundary: '#7fc4a4',
    text: '#e2f3ea',
    textWater: '#e3f7fd',
    halo: 'rgba(6,34,36,0.88)',
    haloWater: 'rgba(6,34,46,0.8)',
  },
};

type Saved = Map<string, unknown>;
const saved = new WeakMap<maplibregl.Map, Saved>();

function colourFor(C: Palette, id: string, type: string): { prop: string; value: string } | null {
  const n = id.toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));

  if (type === 'background') return { prop: 'background-color', value: C.land };

  if (type === 'fill') {
    if (has('water', 'ocean', 'sea', 'lake')) return { prop: 'fill-color', value: C.water };
    if (has('ice', 'glacier')) return { prop: 'fill-color', value: C.ice };
    if (has('wood', 'forest')) return { prop: 'fill-color', value: C.wood };
    if (has('park', 'grass', 'green', 'nature', 'golf', 'garden', 'pitch', 'recreation', 'cemetery', 'wetland'))
      return { prop: 'fill-color', value: C.park };
    if (has('sand', 'beach')) return { prop: 'fill-color', value: C.sand };
    if (has('building')) return { prop: 'fill-color', value: C.building };
    if (has('aero', 'airport', 'runway')) return { prop: 'fill-color', value: C.aero };
    if (has('residential', 'landuse', 'commercial', 'industrial', 'retail', 'school', 'hospital'))
      return { prop: 'fill-color', value: C.built };
    return null;
  }

  if (type === 'fill-extrusion') return { prop: 'fill-extrusion-color', value: C.building };

  if (type === 'line') {
    if (has('waterway', 'river', 'stream', 'canal')) return { prop: 'line-color', value: C.waterLine };
    if (has('boundary', 'admin')) return { prop: 'line-color', value: C.boundary };
    if (has('rail', 'transit', 'subway')) return { prop: 'line-color', value: C.rail };
    if (has('casing')) return { prop: 'line-color', value: C.casing };
    if (has('path', 'pedestrian', 'track', 'footway', 'cycleway', 'steps')) return { prop: 'line-color', value: C.path };
    if (has('motorway', 'trunk')) return { prop: 'line-color', value: C.roadMajor };
    if (has('primary', 'secondary')) return { prop: 'line-color', value: C.roadMain };
    if (has('road', 'street', 'tertiary', 'minor', 'service', 'bridge', 'tunnel', 'highway')) return { prop: 'line-color', value: C.road };
    return null;
  }

  return null;
}

export function applyMapTheme(map: maplibregl.Map, baseLayerIds: string[], look: MapLook) {
  const mem: Saved = saved.get(map) ?? new Map();
  saved.set(map, mem);

  // first back to the original ...
  for (const [key, old] of mem) {
    const [kind, id, prop] = key.split('|');
    if (!map.getLayer(id)) continue;
    if (kind === 'z') {
      const [min, max] = old as [number, number];
      map.setLayerZoomRange(id, min, max);
    } else if (kind === 'l') map.setLayoutProperty(id, prop, old as never);
    else map.setPaintProperty(id, prop, old as never);
  }
  if (look === 'classic') return;

  // ... then the new colours on top
  const C = PALETTES[look];
  const set = (id: string, prop: string, value: unknown, layout = false) => {
    const key = `${layout ? 'l' : 'p'}|${id}|${prop}`;
    try {
      if (!mem.has(key)) mem.set(key, layout ? map.getLayoutProperty(id, prop) : map.getPaintProperty(id, prop));
      if (layout) map.setLayoutProperty(id, prop, value as never);
      else map.setPaintProperty(id, prop, value as never);
    } catch {
      // a layer without this property: ignore
    }
  };

  const from = (id: string, zoom: number) => {
    const l = map.getLayer(id)!;
    const key = `z|${id}|`;
    if (!mem.has(key)) mem.set(key, [l.minzoom ?? 0, l.maxzoom ?? 24]);
    map.setLayerZoomRange(id, zoom, l.maxzoom ?? 24);
  };
  const cartoon = look === 'adventure';

  for (const id of baseLayerIds) {
    const layer = map.getLayer(id);
    if (!layer) continue;
    const type = layer.type as string;

    // the cartoon map draws its own streets, trails and railways
    if (cartoon && type === 'line' && (layer as { sourceLayer?: string }).sourceLayer === 'transportation') {
      set(id, 'visibility', 'none', true);
      continue;
    }

    if (type === 'raster') {
      if (/natural_earth|shaded/i.test(id)) set(id, 'raster-opacity', 0); // we draw our own mountains
      else if (look === 'night') {
        set(id, 'raster-saturation', -0.35);
        set(id, 'raster-contrast', 0.15);
        set(id, 'raster-brightness-max', 0.45);
      }
      continue;
    }

    if (type === 'symbol') {
      if (/shield/i.test(id)) continue; // road numbers keep their own sign colours
      const water = /water|ocean|sea|lake|river/i.test(id);
      set(id, 'text-color', water ? C.textWater : C.text);
      set(id, 'text-halo-color', water ? C.haloWater : C.halo);
      set(id, 'text-halo-width', cartoon ? 2 : 1.5);
      if (cartoon) {
        set(id, 'text-halo-blur', 0);
        set(id, 'text-font', [CARTOON], true);
        set(id, 'text-letter-spacing', water ? 0.08 : 0, true);
        set(id, 'text-transform', 'none', true);
        // street names much earlier than in the basemap
        if (id === 'highway-name-major') from(id, 11.5);
        if (id === 'highway-name-minor') from(id, 13.5);
        if (id === 'highway-name-path') from(id, 13);
        if (/^highway-name/.test(id)) set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 12, 11, 15, 13.5, 18, 17], true);
        if (id === 'highway-name-path') set(id, 'text-color', '#8a3512');
        if (id === 'label_other') set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 8, 11, 13, 14, 16, 17], true);
        if (/^label_(town|village)$/.test(id)) set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 7, 12, 11, 16, 14, 20], true);
        if (id === 'label_city') set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 4, 13, 8, 18, 12, 26], true);
      }
      continue;
    }

    const c = colourFor(C, id, type);
    if (c) set(id, c.prop, c.value);
    if (cartoon) {
      if (/landcover_wood/.test(id)) set(id, 'fill-opacity', 0.75);
      if (id === 'park') set(id, 'fill-opacity', 0.45);
      if (id === 'landuse_residential') set(id, 'fill-opacity', 0.8);
      if (id === 'building') set(id, 'fill-outline-color', '#b98a5e');
      if (type === 'fill-extrusion') set(id, 'fill-extrusion-opacity', 0.9);
    }
    if (type === 'line' && /boundary/i.test(id)) set(id, 'line-opacity', 0.55);
    if (type === 'fill' && /pattern/i.test(id)) set(id, 'fill-opacity', 0.25);

    if (type === 'line' && /road|street|motorway|trunk|primary|secondary|tertiary|path|bridge|tunnel/i.test(id)) {
      set(id, 'line-cap', 'round', true);
      set(id, 'line-join', 'round', true);
    }
  }
}

// ---------------------------------------------------------------
// What makes it an outdoor map: shaded mountains, and a lighter strip of shallow water along the coast. Own layers, added below roads and names.
// ---------------------------------------------------------------
const OWN = ['dv-relief', 'dv-shallow', 'dv-shore'];

export function applyChartExtras(map: maplibregl.Map, look: MapLook, demSource: string | null, feet = false) {
  for (const id of OWN) if (map.getLayer(id)) map.removeLayer(id);
  removeAdventure(map);
  if (look === 'classic') return;
  if (look === 'adventure') {
    if (demSource) addAdventure(map, demSource, feet);
    return;
  }
  const layers = map.getStyle().layers;
  const waterAt = layers.findIndex((l) => l.type === 'fill' && 'source-layer' in l && l['source-layer'] === 'water');
  if (waterAt < 0) return; // the simple raster map: nothing to hook on to
  const water = layers[waterAt] as { id: string; source: string };
  const above = layers[waterAt + 1]?.id;
  const night = look === 'night';

  if (demSource) {
    map.addLayer(
      {
        id: 'dv-relief',
        type: 'hillshade',
        source: demSource,
        paint: {
          'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 10, 0.5, 14, 0.3],
          'hillshade-shadow-color': night ? '#04201c' : '#4d6b52',
          'hillshade-highlight-color': night ? '#5fa48d' : '#ffffff',
          'hillshade-accent-color': night ? '#0d322b' : '#8ba386',
        },
      },
      water.id // under the water, so the sea stays flat
    );
  }
  const sea = ['==', ['get', 'class'], 'ocean'] as never;
  map.addLayer(
    {
      id: 'dv-shallow',
      type: 'line',
      source: water.source,
      'source-layer': 'water',
      filter: sea,
      minzoom: 6,
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': night ? '#2f8fae' : '#c4e8f7',
        // at most 8 px in total: the tiles only carry that much beyond their edge, more would show seams
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 9, 7],
        'line-offset': ['interpolate', ['linear'], ['zoom'], 6, 1.5, 9, 3.5],
        'line-blur': 2,
        'line-opacity': night ? 0.5 : 0.95,
      },
    },
    above
  );
  map.addLayer(
    {
      id: 'dv-shore',
      type: 'line',
      source: water.source,
      'source-layer': 'water',
      filter: sea,
      minzoom: 4,
      layout: { 'line-join': 'round' },
      paint: { 'line-color': night ? '#8fd0c0' : '#4f9cc0', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.4, 9, 0.9, 14, 1.6], 'line-opacity': night ? 0.55 : 0.85 },
    },
    above
  );
}
