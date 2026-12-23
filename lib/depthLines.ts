import type maplibregl from 'maplibre-gl';

// Depth lines on the map:
//  - zoomed out: coarse lines for the whole world (GEBCO contours, tiled map service of NOAA/Esri, about 450 m)
//  - zoomed in (11+): exact lines with depth numbers from official depth grids, calculated by our own server
//    (Canada: CHS NONNA 10 m, Europe: EMODnet). Elsewhere only the coarse overview exists.
const IDS = ['dv-depth-labels', 'dv-depth-fine', 'dv-depth-coarse', 'dv-depth-gebco'];
const SRC = ['dv-depth-vec', 'dv-depth-gebco'];

const GEBCO = 'https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/GEBCO_contours/MapServer/tile/{z}/{y}/{x}';
const LINE = '#ff5a4f';
const MAIN = [10, 25, 50, 100, 200];

export function applyDepthLines(map: maplibregl.Map, on: boolean) {
  if (!on) {
    for (const id of IDS) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of SRC) if (map.getSource(id)) map.removeSource(id);
    return;
  }
  if (map.getSource('dv-depth-vec')) return;
  const before = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

  map.addSource('dv-depth-gebco', {
    type: 'raster',
    tiles: [GEBCO],
    tileSize: 256,
    minzoom: 0,
    maxzoom: 9,
    attribution: 'Depth lines: GEBCO (NOAA/Esri)',
  });
  map.addLayer(
    {
      id: 'dv-depth-gebco',
      type: 'raster',
      source: 'dv-depth-gebco',
      paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.85, 11.5, 0] },
    },
    before
  );

  map.addSource('dv-depth-vec', {
    type: 'vector',
    tiles: [`${window.location.origin}/api/depthlines/v/{z}/{x}/{y}`],
    minzoom: 11,
    maxzoom: 14,
    attribution: 'Depth lines: CHS NONNA, EMODnet, GEBCO',
  });
  const width = ['case', ['in', ['get', 'd'], ['literal', [50, 100, 200]]], 1.8, 1.1] as never;
  map.addLayer(
    {
      id: 'dv-depth-coarse',
      type: 'line',
      source: 'dv-depth-vec',
      'source-layer': 'lines',
      minzoom: 11,
      maxzoom: 13,
      filter: ['in', ['get', 'd'], ['literal', MAIN]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': LINE, 'line-width': width, 'line-opacity': 0.9 },
    },
    before
  );
  map.addLayer(
    {
      id: 'dv-depth-fine',
      type: 'line',
      source: 'dv-depth-vec',
      'source-layer': 'lines',
      minzoom: 13,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': LINE,
        'line-width': ['case', ['in', ['get', 'd'], ['literal', [50, 100, 200]]], 2, ['in', ['get', 'd'], ['literal', MAIN]] as never, 1.4, 0.8] as never,
        'line-opacity': ['case', ['in', ['get', 'd'], ['literal', MAIN]], 0.95, 0.6] as never,
      },
    },
    before
  );
  // numbers along the lines (needs the map's font server; the plain raster map has none)
  if (map.getStyle().glyphs) {
    map.addLayer({
      id: 'dv-depth-labels',
      type: 'symbol',
      source: 'dv-depth-vec',
      'source-layer': 'lines',
      minzoom: 12,
      filter: ['in', ['get', 'd'], ['literal', MAIN]],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 320,
        'text-field': ['concat', ['to-string', ['get', 'd']], ' m'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-keep-upright': true,
        'text-padding': 4,
      },
      paint: { 'text-color': '#b3261e', 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.6 },
    });
  }
}
