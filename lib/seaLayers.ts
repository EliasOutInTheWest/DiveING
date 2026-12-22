import * as maplibregl from 'maplibre-gl';

// Depth contour lines (like a sea chart) and official nautical charts as map layers.
// Contours are drawn in the browser from the same coarse global elevation tiles as the depth map.
const DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

// zoom -> [thin line every, thick line (with number) every], in metres or feet
const THRESHOLDS_M: Record<number, [number, number]> = {
  4: [1000, 4000], 6: [500, 2000], 8: [200, 1000], 9: [100, 500], 10: [50, 200], 11: [20, 100], 12: [10, 50], 13: [5, 20], 14: [2, 10],
};
const THRESHOLDS_FT: Record<number, [number, number]> = {
  4: [3000, 12000], 6: [1500, 6000], 8: [600, 3000], 9: [300, 1500], 10: [150, 600], 11: [60, 300], 12: [30, 150], 13: [15, 60], 14: [6, 30],
};

type DemSourceLike = { contourProtocolUrl: (o: Record<string, unknown>) => string };
let demSource: DemSourceLike | null = null;

async function getDemSource(): Promise<DemSourceLike> {
  if (demSource) return demSource;
  const mod = (await import('maplibre-contour')).default;
  const src = new mod.DemSource({ url: DEM_TILES, encoding: 'terrarium', maxzoom: 12, worker: false, cacheSize: 100 });
  src.setupMaplibre(maplibregl as never);
  demSource = src as unknown as DemSourceLike;
  return demSource;
}

const firstSymbol = (map: maplibregl.Map) => map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

// Official charts as image tiles. Outside their coverage they are simply empty.
// US: NOAA Chart Display Service. Canada: Canadian Hydrographic Service ENC. Not for navigation.
const EXPORT = 'bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image';
const CHARTS: { id: string; url: string; attribution: string }[] = [
  { id: 'chart-noaa', url: `https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/export?${EXPORT}`, attribution: 'Charts: NOAA' },
  { id: 'chart-chs', url: `https://gisp.dfo-mpo.gc.ca/arcgis/rest/services/CHS/ENC_MaritimeChartService/MapServer/exts/MaritimeChartService/MapServer/export?${EXPORT}&dpi=96`, attribution: 'Charts: Canadian Hydrographic Service (Open Government Licence – Canada)' },
];

export async function applyContours(map: maplibregl.Map, on: boolean, imperial: boolean) {
  const key = imperial ? 'ft' : 'm';
  const wanted = `contours-${key}`;
  // remove the other unit's layers
  for (const k of ['m', 'ft']) {
    if (k === key && on) continue;
    for (const l of [`contour-label-${k}`, `contour-major-${k}`, `contour-minor-${k}`]) if (map.getLayer(l)) map.removeLayer(l);
    if (map.getSource(`contours-${k}`)) map.removeSource(`contours-${k}`);
  }
  if (!on || map.getSource(wanted)) return;
  const dem = await getDemSource();
  if (!map.isStyleLoaded() && !map.getStyle()) return;
  if (map.getSource(wanted)) return;
  map.addSource(wanted, {
    type: 'vector',
    tiles: [dem.contourProtocolUrl({ multiplier: imperial ? 3.28084 : 1, thresholds: imperial ? THRESHOLDS_FT : THRESHOLDS_M, contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level', extent: 4096, buffer: 1 })],
    maxzoom: 15,
    attribution: 'Depth: GEBCO / ETOPO1 via Mapzen, contours by maplibre-contour',
  });
  const before = firstSymbol(map);
  const sea = ['<', ['get', 'ele'], 0] as never; // only below sea level
  map.addLayer({ id: `contour-minor-${key}`, type: 'line', source: wanted, 'source-layer': 'contours', filter: ['all', sea, ['==', ['get', 'level'], 0]] as never, paint: { 'line-color': '#1f6fa8', 'line-opacity': 0.5, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 13, 0.9] as never } }, before);
  map.addLayer({ id: `contour-major-${key}`, type: 'line', source: wanted, 'source-layer': 'contours', filter: ['all', sea, ['==', ['get', 'level'], 1]] as never, paint: { 'line-color': '#14507f', 'line-opacity': 0.85, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 13, 1.7] as never } }, before);
  map.addLayer({
    id: `contour-label-${key}`, type: 'symbol', source: wanted, 'source-layer': 'contours', minzoom: 7,
    filter: ['all', sea, ['==', ['get', 'level'], 1]] as never,
    layout: { 'symbol-placement': 'line', 'text-field': ['to-string', ['abs', ['get', 'ele']]] as never, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'symbol-spacing': 280, 'text-keep-upright': true },
    paint: { 'text-color': '#0c3556', 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.6 },
  });
}

export function applyCharts(map: maplibregl.Map, on: boolean) {
  const before = firstSymbol(map);
  for (const c of CHARTS) {
    if (!on) {
      if (map.getLayer(c.id)) map.removeLayer(c.id);
      if (map.getSource(c.id)) map.removeSource(c.id);
      continue;
    }
    if (map.getSource(c.id)) continue;
    map.addSource(c.id, { type: 'raster', tiles: [c.url], tileSize: 256, minzoom: 7, maxzoom: 18, attribution: c.attribution });
    map.addLayer({ id: c.id, type: 'raster', source: c.id, minzoom: 7, paint: { 'raster-opacity': 0.9 } }, before);
  }
}
