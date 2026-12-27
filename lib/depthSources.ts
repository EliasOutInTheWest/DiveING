// Depth data for one map tile, fetched from public map services on the server; lib/depthTile.ts turns it into lines.
//  - detailed, but only for parts of the world and with gaps: CHS NONNA (Canada), EMODnet (Europe)
//  - everywhere: the elevation mosaic of NOAA NCEI (detailed coast surveys, elsewhere ETOPO 2022 with about 450 m)
// depthGrid() lays the detailed data over the worldwide data.
import { fromArrayBuffer } from 'geotiff';
import type { Grid } from '@/lib/depthTile';

export type { Grid };
export const MARGIN = 4; // extra cells around the tile, so that lines continue over the tile edges

const NOAA = process.env.NOAA_DEM_URL ?? 'https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer';
export const NOAA_NAME = 'NOAA NCEI DEM mosaic (worldwide)';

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
const failed = new Map<string, number>(); // a service that doesn't answer is left alone for a few minutes

export function discover(src: Source) {
  let p = found.get(src.id);
  if (!p && Date.now() - (failed.get(src.id) ?? 0) < 180_000) return Promise.reject(new Error(`${src.id} did not answer a moment ago`));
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
    p.catch(() => {
      found.delete(src.id);
      failed.set(src.id, Date.now());
    });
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

function wideBox(b: ReturnType<typeof tileBox>, size: number) {
  const dx = ((b.e - b.w) / size) * MARGIN;
  const dy = ((b.n - b.s) / size) * MARGIN;
  return [b.w - dx, b.s - dy, b.e + dx, b.n + dy].map((n) => n.toFixed(7)).join(',');
}

// ---- one tile of depths, detailed source ----
export async function fetchGrid(src: Source, z: number, x: number, y: number, size = 256): Promise<Grid | null> {
  const cov = await discover(src);
  if (!cov) throw new Error(`no matching coverage in ${src.id}`);
  const b = tileBox(z, x, y);
  const N = size + 2 * MARGIN;
  const bbox = wideBox(b, size);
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
    if (v !== v || Math.abs(v) > 12000) depth[i] = NaN;
    else if (src.mode === 'neg') depth[i] = v < 0 ? -v : NaN; // land = no data
    else depth[i] = flip ? -v : v;
  }
  return { w: g.w, h: g.h, depth };
}

// ---- one tile of depths, worldwide. Land is a negative depth here. ----
export async function fetchWorld(z: number, x: number, y: number, size = 256): Promise<Grid> {
  const N = size + 2 * MARGIN;
  const q = new URLSearchParams({
    f: 'image',
    format: 'tiff',
    pixelType: 'F32',
    bbox: wideBox(tileBox(z, x, y), size),
    bboxSR: '4326',
    imageSR: '4326',
    size: `${N},${N}`,
    interpolation: 'RSP_CubicConvolution', // the coarse data is stretched a lot, bilinear would give lines with corners
    adjustAspectRatio: 'false',
  });
  const res = await fetch(`${NOAA}/exportImage?${q}`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`noaa ${res.status}`);
  const buf = await res.arrayBuffer();
  let g: { w: number; h: number; v: Float32Array };
  try {
    g = await parseTiff(buf);
  } catch {
    throw new Error(`noaa: cannot read answer: ${new TextDecoder().decode(buf.slice(0, 160)).replace(/\s+/g, ' ')}`);
  }
  let valid = 0;
  const depth = g.v.map((v) => {
    if (v !== v || Math.abs(v) > 12000) return NaN;
    valid++;
    return -v;
  });
  if (valid === 0) throw new Error('noaa: no data in this tile');
  return { w: g.w, h: g.h, depth };
}

// how many cells away the next hole or edge of the data is (counted up to max)
function insideBy(g: Grid, max: number) {
  const d = new Uint8Array(g.depth.length);
  for (let i = 0; i < d.length; i++) d[i] = g.depth[i] === g.depth[i] ? max : 0;
  const { w, h } = g;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x) d[i] = Math.min(d[i], d[i - 1] + 1);
      if (y) d[i] = Math.min(d[i], d[i - w] + 1);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
      if (y < h - 1) d[i] = Math.min(d[i], d[i + w] + 1);
    }
  return d;
}

// detailed data on top of the worldwide data, with a soft change over a few cells
export function layOver(top: Grid, base: Grid): Grid {
  const soft = 10;
  const inside = insideBy(top, soft);
  const depth = base.depth.map((b, i) => {
    const t = top.depth[i];
    if (t !== t) return b;
    if (b !== b) return t;
    const k = inside[i] / soft;
    return b + (t - b) * k * k * (3 - 2 * k);
  });
  return { ...base, depth };
}

// the best depths for one tile. null: no service answered.
export async function depthGrid(z: number, x: number, y: number, size = 256): Promise<{ grid: Grid; from: string } | null> {
  const note = (id: string) => (e: Error) => {
    console.error('depthlines', id, z, x, y, e.message);
    return null;
  };
  const world = fetchWorld(z, x, y, size).catch(note('noaa'));
  let detail: Grid | null = null;
  let id = '';
  for (const src of sourcesFor(z, x, y)) {
    const g = await fetchGrid(src, z, x, y, size).catch(note(src.id));
    if (g && g.depth.some((v) => v === v)) {
      detail = g;
      id = src.id;
      break;
    }
  }
  const base = await world;
  if (detail && base && detail.w === base.w && detail.h === base.h) return { grid: layOver(detail, base), from: `${id}+noaa` };
  if (detail) return { grid: detail, from: id };
  return base ? { grid: base, from: 'noaa' } : null;
}
