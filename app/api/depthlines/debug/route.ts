// Self test: open /api/depthlines/debug in the browser. Shows for every depth data source whether it can be reached
// and what it answers, using the tile at Ogden Point (Victoria) and one in Europe. "used" is what the map really gets.
import { contourLines } from '@/lib/contourGrid';
import { depthGrid, discover, fetchGrid, fetchWorld, listCoverages, NOAA_NAME, SOURCES, type Grid } from '@/lib/depthSources';

export const runtime = 'nodejs';
export const maxDuration = 60;

function tile(lon: number, lat: number, z: number) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return { z, x, y };
}

function sum(g: Grid) {
  let min = Infinity;
  let max = -Infinity;
  let valid = 0;
  for (const v of g.depth)
    if (v === v) {
      valid++;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  return { size: `${g.w}x${g.h}`, validCells: valid, depthMin: min, depthMax: max, contourLines: contourLines(g.depth, g.w, g.h, [5, 10, 25, 50, 100]).length };
}

export async function GET() {
  const tests = { nonna: tile(-123.395, 48.41, 13), emodnet: tile(2.35, 51.1, 13) };
  const out: unknown[] = [];
  for (const s of SOURCES) {
    const r: Record<string, unknown> = { source: s.id, service: s.wcs };
    try {
      r.coverages = (await listCoverages(s)).slice(0, 40);
      r.chosen = await discover(s);
      const t = tests[s.id];
      r.testTile = t;
      const g = await fetchGrid(s, t.z, t.x, t.y, 256);
      r.grid = g ? sum(g) : 'none';
      r.ok = true;
    } catch (e) {
      r.ok = false;
      r.error = (e as Error).message;
    }
    out.push(r);
  }
  const t = tests.nonna;
  const started = Date.now();
  try {
    out.push({ source: 'noaa', service: NOAA_NAME, testTile: t, grid: sum(await fetchWorld(t.z, t.x, t.y)), ms: Date.now() - started, ok: true });
  } catch (e) {
    out.push({ source: 'noaa', service: NOAA_NAME, testTile: t, ok: false, error: (e as Error).message, ms: Date.now() - started });
  }
  const used = await depthGrid(t.z, t.x, t.y);
  out.push({ used: used ? used.from : 'none, the browser calculates the lines itself', testTile: t, grid: used ? sum(used.grid) : null });
  return new Response(JSON.stringify(out, null, 2), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
