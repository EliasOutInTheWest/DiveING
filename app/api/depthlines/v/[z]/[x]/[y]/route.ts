// Depth lines as vector tiles (10 m, 25 m, 50 m ... lines with their depth number).
// Source: official depth grids per region (see lib/depthSources.ts). Calculated on the server and cached by Vercel.
import GeoJSONVT from 'geojson-vt';
import { fromGeojsonVt } from 'vt-pbf';
import { contourLines } from '@/lib/contourGrid';
import { fetchGrid, sourcesFor, tileBox } from '@/lib/depthSources';

export const runtime = 'nodejs';
export const maxDuration = 30;

const LEVELS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];

const empty = (maxAge = 3600) =>
  new Response(new Uint8Array(0), {
    headers: { 'content-type': 'application/x-protobuf', 'cache-control': `public, s-maxage=${maxAge}, max-age=300` },
  });

export async function GET(_req: Request, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const { z, x, y } = await ctx.params;
  const zi = Number(z);
  const xi = Number(x);
  const yi = Number(y.replace(/\.pbf$/, ''));
  if (![zi, xi, yi].every(Number.isInteger) || zi < 9 || zi > 15 || xi < 0 || yi < 0 || xi >= 2 ** zi || yi >= 2 ** zi) {
    return new Response('bad tile', { status: 400 });
  }
  const srcs = sourcesFor(zi, xi, yi);
  if (srcs.length === 0) return empty(86400);

  const SIZE = 256;
  for (const src of srcs) {
    try {
      const g = await fetchGrid(src, zi, xi, yi, SIZE);
      if (!g) continue;
      const lines = contourLines(g.depth, g.w, g.h, LEVELS);
      if (lines.length === 0) return empty(86400);
      const b = tileBox(zi, xi, yi);
      const dLon = (b.e - b.w) / SIZE;
      const dLat = (b.n - b.s) / SIZE;
      // grid coordinate -> lon/lat (the grid has one extra cell on each side)
      const features = lines.map((l) => ({
        type: 'Feature' as const,
        properties: { d: l.level },
        geometry: {
          type: 'LineString' as const,
          coordinates: l.pts.map(([gx, gy]) => [b.w + (gx - 1 + 0.5) * dLon, b.n - (gy - 1 + 0.5) * dLat]),
        },
      }));
      const index = new GeoJSONVT({ type: 'FeatureCollection', features }, { maxZoom: zi, indexMaxZoom: zi, tolerance: 1, extent: 4096, buffer: 64 });
      const tile = index.getTile(zi, xi, yi);
      if (!tile) return empty(86400);
      const buf = fromGeojsonVt({ lines: tile }, { version: 2, extent: 4096 });
      return new Response(buf as unknown as BodyInit, {
        headers: {
          'content-type': 'application/x-protobuf',
          'cache-control': 'public, s-maxage=2592000, max-age=86400, stale-while-revalidate=86400',
          'x-depth-source': src.id,
        },
      });
    } catch (e) {
      console.error('depthlines', src.id, zi, xi, yi, (e as Error).message);
    }
  }
  return empty(120); // all sources failed: try again soon
}
