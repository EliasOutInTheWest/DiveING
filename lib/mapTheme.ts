import type maplibregl from 'maplibre-gl';
import { addAdventure, CARTOON, removeAdventure } from '@/lib/adventureLook';

// ---------------------------------------------------------------
// The looks of the map. Only layers that belong to the basemap are touched and
// their original colours are remembered, so "classic" brings them back exactly.
//   adventure = dark green land and clear blue sea, like the start page, with every street, trails
//               and useful places (default, see lib/adventureLook.ts)
//   cartoon   = the same map in bright comic colours
//   classic   = the basemap as it comes
// ---------------------------------------------------------------
export type MapLook = 'adventure' | 'cartoon' | 'classic';
export const isLook = (v: unknown): v is MapLook => v === 'adventure' || v === 'cartoon' || v === 'classic';

type Palette = Record<
  | 'land' | 'water' | 'waterLine' | 'park' | 'wood' | 'sand' | 'ice' | 'building' | 'built' | 'aero' | 'roadMajor' | 'roadMain' | 'road' | 'casing' | 'path' | 'rail' | 'boundary' | 'text' | 'textWater' | 'halo' | 'haloWater',
  string
>;

const PALETTES: Record<'adventure' | 'cartoon', Palette> = {
  adventure: {
    land: '#2c6450',
    water: '#1b86a8', // clear mid blue, like the sea on the start page
    waterLine: '#2aa0c4',
    park: '#2f7354',
    wood: '#1d5140',
    sand: '#b7ab7d',
    ice: '#dfeeee',
    building: '#4f8576',
    built: '#33695b',
    aero: '#3d6f6a',
    roadMajor: '#f7b85f',
    roadMain: '#f3d795',
    road: '#8fb8a0',
    casing: '#0c2a25',
    path: '#ffd98a',
    rail: '#8fb0a4',
    boundary: '#cfe9d4',
    text: '#f0faf3',
    textWater: '#e3f7fd',
    halo: 'rgba(5,30,31,0.92)',
    haloWater: 'rgba(6,52,72,0.75)',
  },
  cartoon: {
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
    rail: '#3b2f3e',
    boundary: '#8a4fd1',
    text: '#3b2f3e',
    textWater: '#0b4f73',
    halo: '#fffdf2',
    haloWater: 'rgba(214,245,255,0.95)',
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
  const cartoon = look === 'cartoon';

  for (const id of baseLayerIds) {
    const layer = map.getLayer(id);
    if (!layer) continue;
    const type = layer.type as string;

    // we draw our own streets, trails and railways
    if (type === 'line' && (layer as { sourceLayer?: string }).sourceLayer === 'transportation') {
      set(id, 'visibility', 'none', true);
      continue;
    }

    if (type === 'raster') {
      if (/natural_earth|shaded/i.test(id)) set(id, 'raster-opacity', 0); // we draw our own mountains
      else if (!cartoon) {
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
        set(id, 'text-font', [CARTOON], true);
        set(id, 'text-letter-spacing', water ? 0.08 : 0, true);
        set(id, 'text-transform', 'none', true);
      }
      {
        set(id, 'text-halo-blur', 0);
        // street names much earlier than in the basemap
        if (id === 'highway-name-major') from(id, 11.5);
        if (id === 'highway-name-minor') from(id, 13.5);
        if (id === 'highway-name-path') from(id, 13);
        if (/^highway-name/.test(id)) set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 12, 11, 15, 13.5, 18, 17], true);
        if (id === 'highway-name-path') set(id, 'text-color', cartoon ? '#8a3512' : '#ffe3a6');
        if (id === 'label_other') set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 8, 11, 13, 14, 16, 17], true);
        if (/^label_(town|village)$/.test(id)) set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 7, 12, 11, 16, 14, 20], true);
        if (id === 'label_city') set(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 4, 13, 8, 18, 12, 26], true);
      }
      continue;
    }

    const c = colourFor(C, id, type);
    if (c) set(id, c.prop, c.value);
    {
      if (/landcover_wood/.test(id)) set(id, 'fill-opacity', 0.75);
      if (id === 'park') set(id, 'fill-opacity', 0.45);
      if (id === 'landuse_residential') set(id, 'fill-opacity', cartoon ? 0.8 : 0.3);
      if (id === 'building') set(id, 'fill-outline-color', cartoon ? '#b98a5e' : '#1c4a40');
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

// Our own streets, mountains, trees, waves and signs (nothing of it in the classic look)
export function applyChartExtras(map: maplibregl.Map, look: MapLook, demSource: string | null, feet = false) {
  removeAdventure(map);
  if (look !== 'classic' && demSource) addAdventure(map, demSource, feet, look);
}
