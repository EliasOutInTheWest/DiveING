// Courts, fields, pools, campsites ... from OpenStreetMap for one square of the map (zoom 11).
// Vercel keeps every square for a week, so the free Overpass servers are asked rarely.
import { askOverpass, PLACE_ZOOM } from '@/lib/osmPlaces';

export const runtime = 'nodejs';
export const maxDuration = 40;

export async function GET(_req: Request, ctx: { params: Promise<{ x: string; y: string }> }) {
  const p = await ctx.params;
  const x = Number(p.x);
  const y = Number(p.y);
  const n = 2 ** PLACE_ZOOM;
  if (![x, y].every(Number.isInteger) || x < 0 || y < 0 || x >= n || y >= n) return Response.json({ error: 'bad tile' }, { status: 400 });
  try {
    const places = await askOverpass(x, y, undefined, 12000, { 'User-Agent': 'DiveING (https://dive-ing-v1.vercel.app)', Accept: 'application/json' });
    return Response.json({ places }, { headers: { 'cache-control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000' } });
  } catch (e) {
    console.error('places', x, y, (e as Error).message);
    // the browser then asks OpenStreetMap itself (lib/placesLayer.ts)
    return Response.json({ error: 'no answer' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
