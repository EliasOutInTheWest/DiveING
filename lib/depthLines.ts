import type maplibregl from 'maplibre-gl';

// Depth lines on the map:
//  - zoomed out: coarse lines for the whole world (GEBCO contours, tiled map service of NOAA/Esri, ends at zoom 9)
//  - from zoom 10: lines with depth numbers as vector tiles. They come from our server (detailed data) or, where the
//    server has nothing, they are calculated in the browser (lib/depthDevice.ts), so they never stop when you zoom in
// The two fade over each other between zoom 10 and 11.
const IDS = ['dv-depth-labels', 'dv-depth-fine', 'dv-depth-coarse', 'dv-depth-gebco'];
const SRC = ['dv-depth-vec', 'dv-depth-gebco'];

const GEBCO = 'https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/GEBCO_contours/MapServer/tile/{z}/{y}/{x}';
const LINE = '#ff5a4f';
const MAIN = [10, 25, 50, 100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000];
const THICK = [50, 100, 200, 500, 1000, 2000, 4000];

let registered = false;

export function applyDepthLines(gl: Pick<typeof maplibregl, 'addProtocol'>, map: maplibregl.Map, on: boolean) {
  if (!on) {
    for (const id of IDS) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of SRC) if (map.getSource(id)) map.removeSource(id);
    return;
  }
  if (map.getSource('dv-depth-vec')) return;
  if (!registered) {
    registered = true;
    gl.addProtocol('dvdepth', async (params, abort) => {
      const { depthTile } = await import('@/lib/depthDevice');
      return { data: await depthTile(params.url, abort.signal) };
    });
  }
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
      maxzoom: 11,
      paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.85, 10.9, 0] },
    },
    before
  );

  map.addSource('dv-depth-vec', {
    type: 'vector',
    tiles: ['dvdepth://{z}/{x}/{y}'],
    minzoom: 10,
    maxzoom: 14,
    attribution: 'Depth: NOAA NCEI, CHS NONNA, EMODnet',
  });
  const isMain = ['in', ['get', 'd'], ['literal', MAIN]];
  const isThick = ['in', ['get', 'd'], ['literal', THICK]];
  map.addLayer(
    {
      id: 'dv-depth-coarse',
      type: 'line',
      source: 'dv-depth-vec',
      'source-layer': 'lines',
      minzoom: 10,
      maxzoom: 12.5,
      filter: isMain as never,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': LINE,
        'line-width': ['case', isThick, 1.8, 1.1] as never,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 10.9, 0.9],
      },
    },
    before
  );
  map.addLayer(
    {
      id: 'dv-depth-fine',
      type: 'line',
      source: 'dv-depth-vec',
      'source-layer': 'lines',
      minzoom: 12.5,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': LINE,
        'line-width': ['case', isThick, 2, isMain, 1.4, 0.9] as never,
        'line-opacity': ['case', isMain, 0.95, 0.78] as never,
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
      minzoom: 11,
      filter: ['any', isMain, ['>=', ['zoom'], 13.5]] as never,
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
