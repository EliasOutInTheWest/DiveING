// Depth lines as vector tiles (5 m, 10 m, 15 m ... lines with their depth number).
// The depths come from lib/depthSources.ts. Calculated on the server and cached by Vercel.
// The header x-depth-source says where the data is from. "none" means that no service answered; the browser then
// calculates the lines itself (lib/depthDevice.ts).
import { calm, linesTile } from '@/lib/depthTile';
import { depthGrid, MARGIN, tileBox } from '@/lib/depthSources';

export const runtime = 'nodejs';
export const maxDuration = 30;

const SIZE = 256;

function answer(body: Uint8Array | null, from: string, seconds: number) {
  return new Response((body ?? new Uint8Array(0)) as unknown as BodyInit, {
    headers: {
      'content-type': 'application/x-protobuf',
      'cache-control': `public, s-maxage=${seconds}, max-age=${Math.min(seconds, 86400)}, stale-while-revalidate=86400`,
      'x-depth-source': from,
    },
  });
}

export async function GET(_req: Request, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const { z, x, y } = await ctx.params;
  const zi = Number(z);
  const xi = Number(x);
  const yi = Number(y.replace(/\.pbf$/, ''));
  if (![zi, xi, yi].every(Number.isInteger) || zi < 9 || zi > 15 || xi < 0 || yi < 0 || xi >= 2 ** zi || yi >= 2 ** zi) {
    return new Response('bad tile', { status: 400 });
  }
  const data = await depthGrid(zi, xi, yi, SIZE);
  if (!data) return answer(null, 'none', 60);
  const b = tileBox(zi, xi, yi);
  const dLon = (b.e - b.w) / SIZE;
  const dLat = (b.n - b.s) / SIZE;
  const tile = linesTile(calm(data.grid), zi, xi, yi, (gx, gy) => [b.w + (gx - MARGIN + 0.5) * dLon, b.n - (gy - MARGIN + 0.5) * dLat]);
  return answer(tile, data.from, data.from === 'noaa' || data.from.includes('+') ? 2592000 : 86400);
}
