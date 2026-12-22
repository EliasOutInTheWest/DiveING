import * as maplibregl from 'maplibre-gl';

// Detailed seafloor depth for Canada (CHS NONNA, 100 m everywhere, 10 m where surveyed).
// Tiles come through our own /api/nonna route. For non-navigational use only.
const LAYERS = [
  { id: 'nonna-100', url: '/api/nonna/100/{z}/{x}/{y}', minzoom: 5, maxzoom: 14 },
  { id: 'nonna-10', url: '/api/nonna/10/{z}/{x}/{y}', minzoom: 10, maxzoom: 18 },
];

export function applyNonna(map: maplibregl.Map, on: boolean) {
  const before = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  for (const l of LAYERS) {
    if (!on) {
      if (map.getLayer(l.id)) map.removeLayer(l.id);
      if (map.getSource(l.id)) map.removeSource(l.id);
      continue;
    }
    if (map.getSource(l.id)) continue;
    map.addSource(l.id, {
      type: 'raster',
      tiles: [new URL(l.url, window.location.origin).toString().replace('%7Bz%7D', '{z}').replace('%7Bx%7D', '{x}').replace('%7By%7D', '{y}')],
      tileSize: 256,
      minzoom: l.minzoom,
      maxzoom: l.maxzoom,
      attribution: 'Seafloor: CHS NONNA (Open Government Licence – Canada), not for navigation',
    });
    map.addLayer({ id: l.id, type: 'raster', source: l.id, minzoom: l.minzoom, paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 150 } }, before);
  }
}
