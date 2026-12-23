// Depth contour lines as map tiles. Source: OpenDEM "GEBCO 2021 contours" (derived from the GEBCO grid, ~450 m resolution).
// Fetched on the server (no browser permission problems) and cached by Vercel. Rough overview only, not for navigation.
export const runtime = 'nodejs';

const WMS = 'https://www.opendem.info/geoserver/opendem/wms';
const LAYER = 'opendem:gebco_2021_contours';
const R = 20037508.342789244;

// 1x1 transparent PNG
const blank = () =>
  new Response(Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0)), {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=300' },
  });

export async function GET(_req: Request, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const { z, x, y } = await ctx.params;
  const zi = Number(z);
  const xi = Number(x);
  const yi = Number(y.replace(/\.png$/, ''));
  if (![zi, xi, yi].every(Number.isInteger) || zi < 3 || zi > 14 || xi < 0 || yi < 0 || xi >= 2 ** zi || yi >= 2 ** zi) {
    return new Response('bad tile', { status: 400 });
  }
  const size = (2 * R) / 2 ** zi;
  const minx = -R + xi * size;
  const maxy = R - yi * size;
  const bbox = [minx, maxy - size, minx + size, maxy].join(',');
  const url = `${WMS}?service=WMS&version=1.1.1&request=GetMap&layers=${encodeURIComponent(LAYER)}&styles=&format=image%2Fpng&transparent=true&srs=EPSG%3A3857&width=256&height=256&bbox=${bbox}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000), next: { revalidate: 86400 } });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return blank();
    return new Response(await res.arrayBuffer(), {
      headers: { 'content-type': type, 'cache-control': 'public, s-maxage=2592000, max-age=86400, stale-while-revalidate=86400' },
    });
  } catch {
    return blank();
  }
}
