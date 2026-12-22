import * as maplibregl from 'maplibre-gl';

// Official nautical charts as a map layer.

const firstSymbol = (map: maplibregl.Map) => map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

// Official charts as image tiles. Outside their coverage they are simply empty.
// US: NOAA Chart Display Service. Canada: Canadian Hydrographic Service ENC. Not for navigation.
const EXPORT = 'bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image';
const CHARTS: { id: string; url: string; attribution: string }[] = [
  { id: 'chart-noaa', url: `https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/export?${EXPORT}`, attribution: 'Charts: NOAA' },
  { id: 'chart-chs', url: `https://gisp.dfo-mpo.gc.ca/arcgis/rest/services/CHS/ENC_MaritimeChartService/MapServer/exts/MaritimeChartService/MapServer/export?${EXPORT}&dpi=96`, attribution: 'Charts: Canadian Hydrographic Service (Open Government Licence – Canada)' },
];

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
