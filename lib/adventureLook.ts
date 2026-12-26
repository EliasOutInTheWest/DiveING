import type * as maplibregl from 'maplibre-gl';

// ---------------------------------------------------------------
// The "Adventure" look: a cartoon map you can really find your way with.
// Own layers on top of the normal basemap data:
//  - every street, chunky, with an outline, from far out down to the last side street
//  - trails, bike paths, ferries and railways
//  - land in coloured steps by height, forests with little trees, waves, an inked shoreline
//  - mountain peaks with name and height, and round badges for useful places
// The street names use a comic font (Fredoka, files in /public/fonts/cartoon, see cartoonFont below).
// ---------------------------------------------------------------

export const INK = '#3b2f3e';
export const CARTOON = 'DV Cartoon';

// Map letters come as ready-made files per 256 characters. We have the Latin ones;
// everything else (Greek, Arabic, Japanese ...) is taken from the normal font of the basemap.
const HAVE = new Set(['0-255', '256-511', '8192-8447']);
export function cartoonFont(url: string): { url: string } {
  const m = decodeURIComponent(url).match(/\/fonts\/([^/]+)\/(\d+-\d+)\.pbf/);
  if (!m || !m[1].startsWith(CARTOON)) return { url };
  if (HAVE.has(m[2])) return { url: `${window.location.origin}/fonts/cartoon/${m[2]}.pbf` };
  return { url: `https://tiles.openfreemap.org/fonts/Noto%20Sans%20Bold/${m[2]}.pbf` };
}

type Expr = maplibregl.ExpressionSpecification;
const ex = (e: unknown) => e as Expr;

// ---------- streets ----------
const ZOOMS = [5, 8, 10, 11, 12, 13, 14, 16, 18, 20];
// width in pixels at the zooms above
const ROADS: { cls: string[]; fill: string; w: number[]; rank: number }[] = [
  { cls: ['motorway', 'trunk'], fill: '#ff9447', w: [0.9, 2, 3, 3.6, 4.4, 5.6, 7.5, 14, 26, 46], rank: 6 },
  { cls: ['primary'], fill: '#ffc83d', w: [0, 1.3, 2.3, 2.9, 3.8, 5, 6.8, 13, 24, 42], rank: 5 },
  { cls: ['secondary'], fill: '#ffe07a', w: [0, 0.8, 1.7, 2.3, 3.1, 4.3, 6, 12, 22, 38], rank: 4 },
  { cls: ['tertiary'], fill: '#fff0b8', w: [0, 0, 1, 1.7, 2.5, 3.6, 5.3, 11, 20, 36], rank: 3 },
  { cls: ['minor', 'busway'], fill: '#ffffff', w: [0, 0, 0.5, 0.9, 1.5, 2.5, 4.2, 9.5, 18, 33], rank: 2 },
  { cls: ['service', 'raceway'], fill: '#fffaf0', w: [0, 0, 0, 0, 0.6, 1.1, 2, 5.5, 11, 20], rank: 1 },
];
const EDGE = [0.3, 0.5, 0.6, 0.65, 0.75, 0.95, 1.3, 2, 2.8, 3.6]; // outline on each side
const ROAD_CLASSES = ROADS.flatMap((r) => r.cls);

const byClass = (pick: (r: (typeof ROADS)[number]) => number | string, other: number | string) => ['match', ['get', 'class'], ...ROADS.flatMap((r) => [r.cls, pick(r)]), other];
const roadWidth = (outline: boolean) => ex(['interpolate', ['exponential', 1.35], ['zoom'], ...ZOOMS.flatMap((z, i) => [z, byClass((r) => (r.w[i] === 0 ? 0 : r.w[i] + (outline ? 2 * EDGE[i] : 0)), 0)])]);
// side streets get a soft outline far out (a dark one would turn a city black) and a dark one close up
const edgeColor = ex([
  'interpolate', ['linear'], ['zoom'],
  11, byClass((r) => (r.rank >= 5 ? '#8a5a35' : r.rank >= 3 ? '#a58a66' : '#bfa985'), '#bfa985'),
  15, byClass((r) => (r.rank >= 3 ? INK : '#6d5a55'), '#6d5a55'),
]);

// ---------- little pictures, drawn here so nothing has to be loaded ----------
type Ctx = CanvasRenderingContext2D;
function paint(w: number, h: number, draw: (c: Ctx) => void) {
  const k = 2;
  const el = document.createElement('canvas');
  el.width = w * k;
  el.height = h * k;
  const c = el.getContext('2d')!;
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  draw(c);
  return c.getImageData(0, 0, w * k, h * k);
}
const shape = (c: Ctx, d: string, fill: string | null, stroke: string | null = INK, width = 1.6) => {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(p);
  }
};

function pine(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  shape(c, 'M-1.5 0h3v4h-3Z', '#8a5a35', '#2f6b3f', 1.2);
  shape(c, 'M0-17 6-8H3.5L8 0H-8L-3.5-8H-6Z', '#4fa657', '#2f6b3f', 1.5);
  shape(c, 'M-1.5-12.5-3.5-9.5', null, '#8fd37c', 1.5);
  c.restore();
}
function bush(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  shape(c, 'M-1.3-1h2.6v5h-2.6Z', '#8a5a35', '#2f6b3f', 1.2);
  shape(c, 'M-4 0a4.5 4.5 0 0 1-2.5-8 5 5 0 0 1 9.5-3.5A4.8 4.8 0 0 1 5 0Z', '#74bf5c', '#2f6b3f', 1.5);
  c.restore();
}

const BADGES: Record<string, { color: string; d: string; of: string[]; from: number }> = {
  camp: { color: '#3f9b4b', d: 'M12 5 4 18.5h16L12 5Z M12 12l-3 6.5 M12 12l3 6.5', of: ['camp_site', 'caravan_site', 'alpine_hut', 'wilderness_hut', 'shelter', 'camp_pitch'], from: 11 },
  view: { color: '#8a4fd1', d: 'M3.5 12C6 8 9 6.5 12 6.5S18 8 20.5 12C18 16 15 17.5 12 17.5S6 16 3.5 12Z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', of: ['viewpoint'], from: 11 },
  marina: { color: '#0a7fb0', d: 'M12 8v12 M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M8 11h8 M5 14c.5 4 3.5 6 7 6s6.5-2 7-6', of: ['marina', 'ferry_terminal', 'dock', 'slipway'], from: 11 },
  picnic: { color: '#3f9b4b', d: 'M5 8h14 M3.5 13h17 M8.5 8 6 18.5 M15.5 8l2.5 10.5', of: ['picnic_site', 'bbq'], from: 13 },
  parking: { color: '#2f6fd6', d: 'M9 19V5h4.5a4 4 0 0 1 0 8H9', of: ['parking'], from: 13 },
  water: { color: '#1b9bd1', d: 'M12 4c3.5 4.5 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.5 5.5-10Z', of: ['drinking_water', 'water_point', 'spring'], from: 13 },
  toilets: { color: '#2f6fd6', d: 'M8 6.5h.01 M16 6.5h.01 M8 10v8.5 M5.5 10h5 M16 10l-3 6h6l-3-6Z M16 16v2.5', of: ['toilets'], from: 13 },
  info: { color: '#8a4fd1', d: 'M12 11v7.5 M12 6.5h.01 M10 11h2 M10 18.5h4', of: ['information'], from: 14 },
  food: { color: '#e0592a', d: 'M8 4.5v15 M5.5 4.5V9a2.5 2.5 0 0 0 5 0V4.5 M16 19.5v-15c-2 1-3 3.5-3 7.5h3', of: ['restaurant', 'fast_food', 'food_court', 'pub', 'bar'], from: 14.5 },
  cafe: { color: '#e0592a', d: 'M5 8.5h11.5v5.5a4.5 4.5 0 0 1-4.5 4.5H9.5A4.5 4.5 0 0 1 5 14V8.5Z M16.5 10h1a2.5 2.5 0 0 1 0 5h-1', of: ['cafe', 'bakery', 'ice_cream'], from: 14.5 },
  shop: { color: '#d1487f', d: 'M4 5.5h2.5l2 9.5h9l2-7H7.3 M9.5 19h.01 M16.5 19h.01', of: ['supermarket', 'convenience', 'grocery', 'outdoor', 'sports', 'bicycle'], from: 14.5 },
  fuel: { color: '#6d5a55', d: 'M5.5 19.5v-15h8v15 M4 19.5h11 M5.5 10h8 M13.5 12h2v4.5a1.8 1.8 0 0 0 3.5 0V9l-2.5-2.5', of: ['fuel', 'charging_station'], from: 14 },
  help: { color: '#d63a3a', d: 'M12 5.5v13 M5.5 12h13', of: ['hospital', 'clinic', 'pharmacy', 'doctors'], from: 13 },
};

function addPictures(map: maplibregl.Map) {
  const add = (id: string, img: ImageData) => {
    if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 });
  };
  const wrap = (w: number, h: number, x: number, y: number, f: (x: number, y: number) => void) => {
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) f(x + dx, y + dy);
  };
  add('adv-trees', paint(128, 128, (c) => {
    const t: [number, number, number, boolean][] = [[22, 26, 0.95, true], [58, 40, 0.8, false], [98, 24, 1.05, true], [38, 74, 1.05, true], [80, 78, 0.95, true], [116, 70, 0.85, false], [14, 112, 0.85, false], [60, 116, 1, true], [102, 120, 0.9, true]];
    for (const [x, y, s, p] of t) wrap(128, 128, x, y, (a, b) => (p ? pine : bush)(c, a, b, s));
  }));
  add('adv-grass', paint(96, 96, (c) => {
    for (const [x, y] of [[18, 22], [64, 40], [34, 72], [82, 86]]) shape(c, `M${x} ${y}c-1-4-2-5-4-6M${x} ${y}c0-4 0-6 .5-8M${x} ${y}c1-4 2-5 4-6`, null, '#6fae4a', 1.5);
  }));
  add('adv-waves', paint(180, 120, (c) => {
    for (const [x, y, s] of [[30, 26, 1], [122, 44, 0.8], [66, 78, 0.9], [150, 102, 1]]) shape(c, `M${x - 13 * s} ${y}q${6.5 * s} ${-7 * s} ${13 * s} 0t${13 * s} 0`, null, 'rgba(255,255,255,0.75)', 2);
  }));
  add('adv-peak', paint(46, 38, (c) => {
    shape(c, 'M3 35 17 9.5l6.5 10L29 12.5 43 35Z', '#a5897a', INK, 2.4);
    shape(c, 'M17 9.5 11.3 20l3.2-1.5 2.7 3 2.6-3.2 1.9.5Z', '#ffffff', INK, 1.4);
    shape(c, 'M29 12.5 25.5 17l1.5 3 2.6-1.8 3.1 2 .8-.7Z', '#ffffff', INK, 1.4);
  }));
  for (const [id, b] of Object.entries(BADGES))
    add(`adv-${id}`, paint(30, 30, (c) => {
      c.beginPath();
      c.arc(15, 15, 12.5, 0, Math.PI * 2);
      c.fillStyle = b.color;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.stroke();
      c.translate(15 - 8.4, 15 - 8.4);
      c.scale(0.7, 0.7);
      shape(c, b.d, null, '#ffffff', 2.7);
    }));
}

const name = ex(['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]);

export function removeAdventure(map: maplibregl.Map) {
  for (const l of map.getStyle().layers) if (l.id.startsWith('adv-')) map.removeLayer(l.id);
}

export function addAdventure(map: maplibregl.Map, demSource: string, feet: boolean) {
  removeAdventure(map);
  const layers = map.getStyle().layers;
  type L = { id: string; type: string; source?: string; 'source-layer'?: string };
  const all = layers as L[];
  const water = all.find((l) => l.type === 'fill' && l['source-layer'] === 'water');
  if (!water?.source) return; // the simple raster map has no street data to draw
  const source = water.source;
  addPictures(map);

  const after = (l?: L) => (l ? all[all.indexOf(l) + 1]?.id : undefined);
  const ground = all.find((l) => l.type === 'fill')?.id;
  const wood = all.find((l) => l.id === 'landcover_wood');
  const grass = all.find((l) => l.id === 'landcover_grass');
  const aboveWater = after(water);
  const road = all.find((l) => l.type === 'line' && l['source-layer'] === 'transportation')?.id ?? aboveWater;
  const names = all.find((l) => l.type === 'symbol' && l['source-layer'] === 'place')?.id;
  const streetNames = all.find((l) => l.type === 'symbol' && l['source-layer'] === 'transportation_name')?.id;
  const add = (l: unknown, before?: string) => map.addLayer(l as maplibregl.LayerSpecification, before);
  const vec = (sl: string) => ({ source, 'source-layer': sl });

  // ---------- the ground: steps of colour by height, like a model landscape ----------
  const steps: [number, string][] = [[-20, '#d9ec9f'], [80, '#c9e58a'], [250, '#b5da78'], [500, '#a0cc6a'], [850, '#c5cd7c'], [1250, '#d8c283'], [1700, '#c9a77c'], [2300, '#bba394'], [3000, '#f3f6fa']];
  const relief: unknown[] = [-500, steps[0][1]];
  steps.forEach(([m, c], i) => {
    if (i > 0) relief.push(m - 4, steps[i - 1][1]);
    relief.push(m, c);
  });
  add({ id: 'adv-ground', type: 'color-relief', source: demSource, paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...relief], 'color-relief-opacity': 1 } }, ground);
  add({
    id: 'adv-hills', type: 'hillshade', source: demSource,
    paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 5, 0.3, 10, 0.42, 14, 0.25], 'hillshade-shadow-color': '#5c7a3a', 'hillshade-highlight-color': '#fdffe6', 'hillshade-accent-color': '#8aa650' },
  }, ground);
  // towns: warm cream, so they stand out from the countryside
  add({ id: 'adv-town', type: 'fill', ...vec('landuse'), minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'retail', 'industrial']]], paint: { 'fill-color': '#fdeec9', 'fill-opacity': 0.8 } }, ground);
  if (grass) add({ id: 'adv-grass', type: 'fill', ...vec('landcover'), minzoom: 11, filter: ['==', ['get', 'class'], 'grass'], paint: { 'fill-pattern': 'adv-grass', 'fill-opacity': 0.8 } }, after(grass));
  if (wood) add({ id: 'adv-trees', type: 'fill', ...vec('landcover'), minzoom: 8, filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-pattern': 'adv-trees', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 10, 1, 15, 0.9] } }, after(wood));

  // ---------- water: waves, foam and an inked shoreline ----------
  const sea = ['==', ['get', 'class'], 'ocean'];
  const round = { 'line-join': 'round', 'line-cap': 'round' };
  add({ id: 'adv-waves', type: 'fill', ...vec('water'), minzoom: 5, filter: ['in', ['get', 'class'], ['literal', ['ocean', 'lake']]], paint: { 'fill-pattern': 'adv-waves', 'fill-opacity': 0.75 } }, aboveWater);
  add({
    id: 'adv-foam', type: 'line', ...vec('water'), minzoom: 6, filter: sea, layout: round,
    paint: { 'line-color': '#d7f6ff', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 9, 6], 'line-offset': ['interpolate', ['linear'], ['zoom'], 6, 1.5, 9, 4] },
  }, aboveWater);
  add({
    id: 'adv-shore', type: 'line', ...vec('water'), minzoom: 4, filter: ['!=', ['get', 'class'], 'swimming_pool'], layout: round,
    paint: { 'line-color': INK, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 8, 1.2, 12, 2, 16, 3] },
  }, aboveWater);

  // ---------- ferries, trails, railways ----------
  const isLine = ['==', ['geometry-type'], 'LineString'];
  add({ id: 'adv-ferry', type: 'line', ...vec('transportation'), minzoom: 7, filter: ['==', ['get', 'class'], 'ferry'], paint: { 'line-color': '#0a5c86', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1.2, 14, 2.6], 'line-dasharray': [3, 2.2] } }, road);

  const trail = ['all', isLine, ['in', ['get', 'class'], ['literal', ['path', 'track']]]];
  const footway = ['in', ['coalesce', ['get', 'subclass'], ''], ['literal', ['footway', 'pedestrian', 'steps', 'platform', 'corridor']]];
  const bike = ['any', ['==', ['get', 'subclass'], 'cycleway'], ['has', 'mtb_scale']];
  const trailColor = ['case', bike, '#6b3fb5', '#a3431a'];
  const width = (a: number, plus = 0) => ['interpolate', ['exponential', 1.3], ['zoom'], 11, 1.9 * a + plus * 0.7, 14, 3 * a + plus, 16, 4.2 * a + plus, 19, 7 * a + plus];
  // real trails early, the many city footpaths only close up and thinner
  add({ id: 'adv-trail-edge', type: 'line', ...vec('transportation'), minzoom: 11, filter: ['all', trail, ['!', footway]], layout: round, paint: { 'line-color': '#fffbe9', 'line-width': width(1, 2.6), 'line-opacity': 0.95 } }, road);
  add({ id: 'adv-foot', type: 'line', ...vec('transportation'), minzoom: 14.5, filter: ['all', trail, footway], paint: { 'line-color': '#b98a5e', 'line-width': width(0.45), 'line-dasharray': [1.6, 1.2] } }, road);
  add({ id: 'adv-trail', type: 'line', ...vec('transportation'), minzoom: 11, filter: ['all', trail, ['!', footway]], paint: { 'line-color': trailColor, 'line-width': width(1), 'line-dasharray': [2.2, 1.2] } }, road);

  const rail = ['all', isLine, ['in', ['get', 'class'], ['literal', ['rail', 'transit']]], ['!=', ['get', 'brunnel'], 'tunnel']];
  add({ id: 'adv-rail-edge', type: 'line', ...vec('transportation'), minzoom: 9, filter: rail, paint: { 'line-color': INK, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 14, 3, 18, 6] } }, road);
  add({ id: 'adv-rail', type: 'line', ...vec('transportation'), minzoom: 11, filter: rail, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 14, 1.6, 18, 3.6], 'line-dasharray': [4, 4] } }, road);

  // ---------- streets: tunnels, then the ground, then bridges ----------
  const isRoad = ['all', isLine, ['in', ['get', 'class'], ['literal', ROAD_CLASSES]]];
  const sort = byClass((r) => r.rank, 0);
  const levels: [string, unknown, boolean][] = [
    ['tunnel', ['==', ['get', 'brunnel'], 'tunnel'], true],
    ['road', ['!', ['in', ['coalesce', ['get', 'brunnel'], ''], ['literal', ['tunnel', 'bridge']]]], false],
    ['bridge', ['==', ['get', 'brunnel'], 'bridge'], false],
  ];
  for (const [id, where, tunnel] of levels) {
    const cap = { 'line-join': 'round', 'line-cap': id === 'road' ? 'round' : 'butt', 'line-sort-key': sort };
    add({ id: `adv-${id}-edge`, type: 'line', ...vec('transportation'), filter: ['all', isRoad, where], layout: cap, paint: { 'line-color': id === 'bridge' ? INK : edgeColor, 'line-width': roadWidth(true), ...(tunnel ? { 'line-dasharray': [1.2, 0.6] } : {}) } }, road);
    add({ id: `adv-${id}`, type: 'line', ...vec('transportation'), filter: ['all', isRoad, where], layout: cap, paint: { 'line-color': byClass((r) => r.fill, '#ffffff'), 'line-width': roadWidth(false), 'line-opacity': tunnel ? 0.6 : 1 } }, road);
  }

  // ---------- names and useful places ----------
  const text = { 'text-font': [CARTOON], 'text-max-width': 8 };
  const halo = { 'text-color': INK, 'text-halo-color': '#fffdf2', 'text-halo-width': 1.8 };
  add({ id: 'adv-housenumber', type: 'symbol', ...vec('housenumber'), minzoom: 17, layout: { ...text, 'text-field': ['get', 'housenumber'], 'text-size': 11 }, paint: { 'text-color': '#6d5a55', 'text-halo-color': '#fffdf2', 'text-halo-width': 1.2 } }, streetNames ?? names);

  for (const [id, b] of Object.entries(BADGES))
    add({
      id: `adv-poi-${id}`, type: 'symbol', ...vec('poi'), minzoom: b.from, filter: ['in', ['get', 'subclass'], ['literal', b.of]],
      layout: {
        ...text, 'icon-image': `adv-${id}`, 'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.75, 16, 1], 'icon-padding': 3,
        'text-field': ['step', ['zoom'], '', 15, name], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.25], 'text-optional': true,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
      },
      paint: halo,
    }, names);

  const height = feet ? ['concat', ['to-string', ['get', 'ele_ft']], ' ft'] : ['concat', ['to-string', ['get', 'ele']], ' m'];
  add({
    id: 'adv-peaks', type: 'symbol', ...vec('mountain_peak'), minzoom: 8, filter: ['in', ['get', 'class'], ['literal', ['peak', 'volcano']]],
    layout: {
      ...text, 'icon-image': 'adv-peak', 'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 13, 1], 'icon-anchor': 'bottom',
      'text-field': ['format', ['coalesce', name, ''], {}, ['case', ['has', 'ele'], ['concat', '\n', height], ''], { 'font-scale': 0.85 }],
      'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 14], 'text-anchor': 'top', 'text-offset': [0, 0.15], 'text-optional': true, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
    },
    paint: halo,
  }, names);
}
