// Is a spot really by the sea? The wave and tide model has cells of several kilometres, so it also answers for a
// lake or a pool that is a few kilometres inland. The height of the ground tells the difference: if no point around
// the spot is at sea level, there is no tide and no current to show.
// Heights: Copernicus DEM GLO-90 through the elevation API of Open-Meteo.

const RINGS = [250, 600]; // metres around the spot, 8 points each
const SEA_LEVEL = 3.5; // m

export function pointsAround(lat: number, lng: number): { lat: number; lng: number }[] {
  const out = [{ lat, lng }];
  const perLng = 111320 * Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  for (const r of RINGS) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      out.push({ lat: lat + (Math.cos(a) * r) / 110570, lng: lng + (Math.sin(a) * r) / perLng });
    }
  }
  return out;
}

// null = not known, then everything is shown
export function isBySea(heights: unknown): boolean | null {
  if (!Array.isArray(heights)) return null;
  const known = heights.filter((h): h is number => typeof h === 'number' && Number.isFinite(h));
  if (known.length === 0) return null;
  return Math.min(...known) <= SEA_LEVEL;
}
