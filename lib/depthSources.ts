// Detailed depth data per region, fetched from public map services (WCS) on the server.
// Each source gives a grid of depths for one map tile; lib/contourGrid.ts turns it into depth lines.
import { fromArrayBuffer } from 'geotiff';

export type Grid = { w: number; h: number; depth: Float32Array };

export type Source = {
  id: 'nonna' | 'emodnet';
  name: string;
  licence: string;
  wcs: string; // WCS 1.0.0 endpoint
  pick: RegExp; // finds the coverage in the service's list
  bbox: [number, number, number, number]; // lon min, lat min, lon max, lat max (rough area it covers)
  mode: 'auto' | 'neg'; // auto: sign decided from the data (sea-only product); neg: only negative heights are sea
};

export const SOURCES: Source[] = [
  {
    id: 'nonna',
    name: 'CHS NONNA-10 (Canada, 10 m)',
    licence: 'Contains information licensed under the Open Government Licence – Canada. Not for navigation.',
    wcs: process.env.NONNA_WCS_URL ?? 'https://nonna-geoserver.data.chs-shc.ca/geoserver/wcs',
    pick: /nonna[ _-]?10(?!\d)/i,
    bbox: [-142, 41, -50, 84],
    mode: 'auto',
  },
  {
    id: 'emodnet',
    name: 'EMODnet Bathymetry (Europe, about 115 m)',
    licence: 'EMODnet Bathymetry Consortium. Not for navigation.',
    wcs: process.env.EMODNET_WCS_URL ?? 'https://ows.emodnet-bathymetry.eu/wcs',
    pick: /(^|:)mean$|dtm.*mean|mean.*dtm/i,
    bbox: [-36, 24, 43, 84],
    mode: 'neg',
  },
];

export function tileBox(z: number, x: number, y: number) {
  const n = 2 ** z;
  const lon = (t: number) => (t / n) * 360 - 180;
  const lat = (t: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180) / Math.PI;
  return { w: lon(x), e: lon(x + 1), n: lat(y), s: lat(y + 1) };
}

export function sourcesFor(z: number, x: number, y: number) {
  const b = tileBox(z, x, y);
  return SOURCES.filter((s) => b.e > s.bbox[0] && b.w < s.bbox[2] && b.n > s.bbox[1] && b.s < s.bbox[3]);
}

// ---- coverage discovery (cached while the server instance lives) ----
const found = new Map<string, Promise<{ name: string; formats: string[] } | null>>();

export function discover(src: Source) {
  let p = found.get(src.id);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${src.wcs}?service=WCS&version=1.0.0&request=GetCapabilities`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`capabilities ${res.status}`);
      const xml = await res.text();
      const brief = xml.split(/<(?:wcs:)?CoverageOfferingBrief>/i).slice(1);
      const names = brief.map((b) => (b.match(/<(?:wcs:)?name>([^<]+)</i) ?? [])[1]).filter(Boolean) as string[];
      const name = names.find((n) => src.pick.test(n));
      const formats = [...xml.matchAll(/<(?:wcs:)?formats[^>]*>([^<]+)</gi)].map((m) => m[1].trim());
      return name ? { name, formats: [...new Set(formats)] } : null;
    })();
    found.set(src.id, p);
    p.catch(() => found.delete(src.id)); // try again next time after an error
  }
  return p;
}

export async function listCoverages(src: Source) {
  const res = await fetch(`${src.wcs}?service=WCS&version=1.0.0&request=GetCapabilities`, { signal: AbortSignal.timeout(8000) });
  const xml = await res.text();
  return [...xml.matchAll(/<(?:wcs:)?CoverageOfferingBrief>[\s\S]*?<(?:wcs:)?name>([^<]+)</gi)].map((m) => m[1]);
}

// ---- parsing ----
function parseArcGrid(text: string): { w: number; h: number; v: Float32Array } {
  const head: Record<string, number> = {};
  let i = 0;
  for (let k = 0; k < 8; k++) {
    const nl = text.indexOf('\n', i);
    const line = text.slice(i, nl).trim();
    const m = line.match(/^([A-Za-z_]+)\s+(\S+)$/);
    if (!m || !/^(ncols|nrows|xllcorner|yllcorner|xllcenter|yllcenter|cellsize|dx|dy|nodata_value)$/i.test(m[1])) break;
    head[m[1].toLowerCase()] = Number(m[2]);
    i = nl + 1;
  }
  const w = head.ncols;
  const h = head.nrows;
  if (!w || !h) throw new Error('not an ArcGrid');
  const nodata = head.nodata_value ?? -9999;
  const v = new Float32Array(w * h);
  let n = 0;
  for (const tok of text.slice(i).split(/\s+/)) {
    if (!tok) continue;
    const x = Number(tok);
    if (n < v.length) v[n++] = x === nodata ? NaN : x;
  }
  return { w, h, v };
}

async function parseTiff(buf: ArrayBuffer): Promise<{ w: number; h: number; v: Float32Array }> {
  const tiff = await fromArrayBuffer(buf);
  const img = await tiff.getImage();
  const nodata = img.getGDALNoData();
  const r = (await img.readRasters({ interleave: false })) as unknown as ArrayLike<number>[];
  const band = r[0];
  const v = new Float32Array(band.length);
  for (let i = 0; i < band.length; i++) {
    const x = band[i];
    v[i] = x === nodata || !Number.isFinite(x) ? NaN : x;
  }
  return { w: img.getWidth(), h: img.getHeight(), v };
}

// ---- one tile of depths ----
export async function fetchGrid(src: Source, z: number, x: number, y: number, size = 256): Promise<Grid | null> {
  const cov = await discover(src);
  if (!cov) throw new Error(`no matching coverage in ${src.id}`);
  const b = tileBox(z, x, y);
  // one extra cell around the tile so that lines continue over the tile edges
  const dx = (b.e - b.w) / size;
  const dy = (b.n - b.s) / size;
  const N = size + 2;
  const bbox = [b.w - dx, b.s - dy, b.e + dx, b.n + dy].map((n) => n.toFixed(7)).join(',');
  const fmt = cov.formats.find((f) => /arcgrid$/i.test(f)) ?? cov.formats.find((f) => /geotiff/i.test(f)) ?? 'GeoTIFF';
  const url =
    `${src.wcs}?service=WCS&version=1.0.0&request=GetCoverage&coverage=${encodeURIComponent(cov.name)}` +
    `&crs=EPSG:4326&bbox=${bbox}&width=${N}&height=${N}&format=${encodeURIComponent(fmt)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`coverage ${res.status}`);
  const buf = await res.arrayBuffer();
  const asText = /arcgrid/i.test(fmt);
  let g: { w: number; h: number; v: Float32Array };
  try {
    g = asText ? parseArcGrid(new TextDecoder().decode(buf)) : await parseTiff(buf);
  } catch (e) {
    // service answered with an error document or another format
    const head = new TextDecoder().decode(buf.slice(0, 200));
    throw new Error(`cannot read answer (${fmt}): ${head.replace(/\s+/g, ' ').slice(0, 120)}`);
  }
  // sea depth (positive down)
  const depth = new Float32Array(g.v.length);
  let neg = 0;
  let pos = 0;
  for (const v of g.v) if (v === v) (v < 0 ? neg++ : pos++);
  const flip = src.mode === 'neg' ? true : neg >= pos; // auto: a sea-only product with mostly negative numbers means "height", otherwise already "depth"
  for (let i = 0; i < g.v.length; i++) {
    const v = g.v[i];
    if (v !== v) depth[i] = NaN;
    else if (src.mode === 'neg') depth[i] = v < 0 ? -v : NaN; // land = no data
    else depth[i] = flip ? -v : v;
  }
  return { w: g.w, h: g.h, depth };
}
