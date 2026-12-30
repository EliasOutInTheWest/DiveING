import type * as maplibregl from 'maplibre-gl';
import { currentLang, tr } from '@/lib/i18n';

// Place names on the map in the language of the site, where OpenStreetMap has them.
// Hindi keeps the English names: the map draws text letter by letter and cannot join Devanagari.
const ownName = (): unknown[] => {
  const lang = currentLang();
  if (lang === 'en' || lang === 'hi') return [];
  return lang === 'zh' ? [['get', 'name:zh-Hans'], ['get', 'name:zh']] : [['get', `name:${lang}`]];
};
const FALLBACK = [['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
export const placeName = (): unknown => ['coalesce', ...ownName(), ...FALLBACK];

// the names that the base map draws itself (towns, streets, water): ours first, otherwise what was there before
export function translateBasemap(map: maplibregl.Map, layers: string[]) {
  const own = ownName();
  if (!own.length) return;
  for (const id of layers) {
    if (map.getLayer(id)?.type !== 'symbol') continue;
    const field = map.getLayoutProperty(id, 'text-field') as unknown;
    if (JSON.stringify(field ?? '').includes('name')) map.setLayoutProperty(id, 'text-field', ['coalesce', ...own, ...(Array.isArray(field) ? [field] : FALLBACK)] as never);
  }
}

// the buttons that come with the map library
export const mapWords = () => ({
  'NavigationControl.ZoomIn': tr('Zoom in'),
  'NavigationControl.ZoomOut': tr('Zoom out'),
  'NavigationControl.ResetBearing': tr('Turn the map back to north'),
  'GeolocateControl.FindMyLocation': tr('Show where I am'),
  'GeolocateControl.LocationNotAvailable': tr('Your location is not available'),
  'AttributionControl.ToggleAttribution': tr('Where the map data comes from'),
  'Map.Title': tr('Map'),
});
