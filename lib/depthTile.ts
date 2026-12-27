// Turns a grid of depths into one map tile with depth lines (vector tile, layer "lines", property d = depth in metres).
// Used by the server (lib/depthSources.ts) and, when no server data exists, by the browser (lib/depthDevice.ts).
import GeoJSONVT from 'geojson-vt';
import { fromGeojsonVt } from 'vt-pbf';
import { contourLines } from '@/lib/contourGrid';

export const LEVELS = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000];

export type Grid = { w: number; h: number; depth: Float32Array }; // row 0 = north, metres positive down, NaN = no data

// smooths the grid a little (weights 1-2-1), so that single noisy cells don't make tiny circles. No data stays no data.
export function calm(g: Grid, rounds = 1): Grid {
  let from = g.depth;
  for (let k = 0; k < rounds; k++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const to = new Float32Array(from.length);
      for (let y = 0; y < g.h; y++)
        for (let x = 0; x < g.w; x++) {
          const i = y * g.w + x;
          const v = from[i];
          if (v !== v) {
            to[i] = NaN;
            continue;
          }
          const a = x - dx >= 0 && y - dy >= 0 ? from[i - dx - dy * g.w] : v;
          const b = x + dx < g.w && y + dy < g.h ? from[i + dx + dy * g.w] : v;
          to[i] = (2 * v + (a === a ? a : v) + (b === b ? b : v)) / 4;
        }
      from = to;
    }
  }
  return { ...g, depth: from };
}

// lonLat: grid coordinate -> position. The grid may reach over the edges of the tile, the rest is cut off here.
export function linesTile(g: Grid, z: number, x: number, y: number, lonLat: (gx: number, gy: number) => [number, number]): Uint8Array | null {
  const lines = contourLines(g.depth, g.w, g.h, LEVELS);
  if (lines.length === 0) return null;
  const features = lines.map((l) => ({
    type: 'Feature' as const,
    properties: { d: l.level },
    geometry: { type: 'LineString' as const, coordinates: l.pts.map(([gx, gy]) => lonLat(gx, gy)) },
  }));
  const index = new GeoJSONVT({ type: 'FeatureCollection', features }, { maxZoom: z, indexMaxZoom: z, tolerance: 1, extent: 4096, buffer: 64 });
  const tile = index.getTile(z, x, y);
  return tile ? fromGeojsonVt({ lines: tile }, { version: 2, extent: 4096 }) : null;
}
