// Map tiles of the Canadian Hydrographic Service seafloor data (CHS NONNA, 10 m and 100 m).
// We fetch them on the server so the browser does not need special permission (CORS) from the government server,
// and Vercel caches them. Source: https://open.canada.ca/data/dataset/d3881c4c-650d-4070-bf9b-1e00aabf0a1d (Open Government Licence – Canada).
// Data is for NON-navigational use only.
export const runtime = 'nodejs';

const WMS = 'https://nonna-geoserver.data.chs-shc.ca/geoserver/wms';
const R = 20037508.342789244;
const NAMES: Record<string, string> = { '10': 'nonna:NONNA 10', '100': 'nonna:NONNA 100' };

const blank = () =>
  new Response(Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0)), {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=300' },
  });

export async function GET(_req: Request, ctx: { params: Promise<{ layer: string; z: string; x: string; y: string }> }) {
  const { layer, z, x, y } = await ctx.params;
  const name = NAMES[layer];
  const zi = Number(z);
  const xi = Number(x);
  const yi = Number(y.replace(/\.png$/, ''));
  if (!name || !Number.isInteger(zi) || !Number.isInteger(xi) || !Number.isInteger(yi) || zi < 3 || zi > 18 || xi < 0 || yi < 0 || xi >= 2 ** zi || yi >= 2 ** zi) {
    return new Response('bad tile', { status: 400 });
  }
  // only tiles near Canada's coasts are worth asking for (keeps the load on the government server small)
  const lng = (xi / 2 ** zi) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (yi + 0.5)) / 2 ** zi))) * 180) / Math.PI;
  if (lat < 40 || lat > 85 || lng > -40 || lng < -170) return blank();

  const size = (2 * R) / 2 ** zi;
  const minx = -R + xi * size;
  const maxy = R - yi * size;
  const bbox = [minx, maxy - size, minx + size, maxy].join(',');
  const url = `${WMS}?service=WMS&version=1.1.1&request=GetMap&layers=${encodeURIComponent(name)}&styles=&format=image%2Fpng&transparent=true&srs=EPSG%3A3857&width=256&height=256&bbox=${bbox}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000), next: { revalidate: 86400 } });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return blank();
    return new Response(await res.arrayBuffer(), {
      headers: { 'content-type': type, 'cache-control': 'public, s-maxage=604800, max-age=86400, stale-while-revalidate=86400' },
    });
  } catch {
    return blank();
  }
}
