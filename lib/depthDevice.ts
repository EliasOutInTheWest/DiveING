// Depth lines calculated in the browser. The map asks for tiles with the address dvdepth://z/x/y (lib/depthLines.ts):
//  1. our own server, which has the detailed data (app/api/depthlines)
//  2. if the server has nothing or doesn't answer: the same worldwide elevation tiles as the depth map,
//     so there are always lines, only less exact ones
import { calm, linesTile, type Grid } from '@/lib/depthTile';

const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const DEM_ZOOM = 9; // finer tiles have patches with hard edges in the sea
const COAST_ZOOM = 12; // only used to know what is land
const CELLS = 96;
const EDGE = 3;

let misses = 0; // times in a row that the server had nothing
let quietUntil = 0;

async function fromServer(z: number, x: number, y: number, stop: AbortSignal): Promise<ArrayBuffer | null> {
  if (Date.now() < quietUntil) return null;
  const mine = new AbortController();
  const abort = () => mine.abort();
  stop.addEventListener('abort', abort);
  const timer = setTimeout(abort, 9000);
  try {
    const res = await fetch(`/api/depthlines/v/${z}/${x}/${y}`, { signal: mine.signal });
    const from = res.headers.get('x-depth-source');
    if (!res.ok || !from || from === 'none') throw new Error('no data');
    const data = await res.arrayBuffer();
    misses = 0;
    return data;
  } catch (e) {
    if (stop.aborted) throw e; // the map moved on, says nothing about the server
    if (++misses >= 4) {
      misses = 0;
      quietUntil = Date.now() + 300_000;
    }
    return null;
  } finally {
    clearTimeout(timer);
    stop.removeEventListener('abort', abort);
  }
}

// ---- elevation tiles ----
const store = new Map<string, Promise<Float32Array | null>>();

function heights(z: number, x: number, y: number): Promise<Float32Array | null> {
  const n = 2 ** z;
  if (y < 0 || y >= n) return Promise.resolve(null);
  const key = `${z}/${((x % n) + n) % n}/${y}`;
  let p = store.get(key);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${DEM}/${key}.png`);
      if (!res.ok) throw new Error(`elevation ${res.status}`);
      const img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      if (!g) return null;
      g.drawImage(img, 0, 0);
      const { data } = g.getImageData(0, 0, 256, 256);
      const h = new Float32Array(65536);
      for (let i = 0; i < 65536; i++) h[i] = data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768;
      return h;
    })();
    store.set(key, p);
    p.catch(() => store.delete(key));
    if (store.size > 60) store.delete(store.keys().next().value as string);
  }
  return p;
}

// reads heights at any position (in pixels of the whole world at that zoom) after loading the tiles of an area
async function area(z: number, x0: number, y0: number, x1: number, y1: number) {
  const tiles = new Map<string, Float32Array | null>();
  const jobs: Promise<void>[] = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor(y1 / 256); ty++)
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor(x1 / 256); tx++) jobs.push(heights(z, tx, ty).then((h) => void tiles.set(`${tx}/${ty}`, h)));
  await Promise.all(jobs);
  return (px: number, py: number) => {
    const tx = Math.floor(px / 256);
    const ty = Math.floor(py / 256);
    const t = tiles.get(`${tx}/${ty}`);
    return t ? t[(py - ty * 256) * 256 + (px - tx * 256)] : NaN;
  };
}

const cubic = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

async function onDevice(z: number, x: number, y: number): Promise<ArrayBuffer> {
  const N = CELLS + 2 * EDGE;
  // cell -> pixel of the elevation tiles at zoom dz
  const place = (dz: number) => {
    const k = (256 * 2 ** dz) / 2 ** z;
    return { x: (i: number) => (x + (i - EDGE + 0.5) / CELLS) * k - 0.5, y: (j: number) => (y + (j - EDGE + 0.5) / CELLS) * k - 0.5 };
  };
  const dz = Math.min(z, DEM_ZOOM);
  const cz = Math.min(z, COAST_ZOOM);
  const p = place(dz);
  const c = place(cz);
  // only the tile itself is asked for the coast, cells over its edge take the nearest pixel
  const own = (256 * 2 ** cz) / 2 ** z;
  const near = (v: number, t: number) => Math.max(Math.ceil(t * own), Math.min(Math.ceil((t + 1) * own) - 1, Math.round(v)));
  const [deep, coast] = await Promise.all([
    area(dz, Math.floor(p.x(0)) - 1, Math.floor(p.y(0)) - 1, Math.floor(p.x(N - 1)) + 2, Math.floor(p.y(N - 1)) + 2),
    area(cz, near(c.x(0), x), near(c.y(0), y), near(c.x(N - 1), x), near(c.y(N - 1), y)),
  ]);
  const depth = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    const py = p.y(j);
    const y0 = Math.floor(py);
    for (let i = 0; i < N; i++) {
      if (coast(near(c.x(i), x), near(c.y(j), y)) > 0.5) {
        depth[j * N + i] = NaN; // land
        continue;
      }
      const px = p.x(i);
      const x0 = Math.floor(px);
      const row = (r: number) => cubic(deep(x0 - 1, y0 + r), deep(x0, y0 + r), deep(x0 + 1, y0 + r), deep(x0 + 2, y0 + r), px - x0);
      depth[j * N + i] = -cubic(row(-1), row(0), row(1), row(2), py - y0);
    }
  }
  const grid: Grid = { w: N, h: N, depth };
  const n = 2 ** z;
  const tile = linesTile(calm(grid), z, x, y, (gx, gy) => [
    ((x + (gx - EDGE + 0.5) / CELLS) / n) * 360 - 180,
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + (gy - EDGE + 0.5) / CELLS)) / n))) * 180) / Math.PI,
  ]);
  return tile ? (tile.buffer.slice(tile.byteOffset, tile.byteOffset + tile.byteLength) as ArrayBuffer) : new ArrayBuffer(0);
}

export async function depthTile(url: string, stop: AbortSignal): Promise<ArrayBuffer> {
  const [z, x, y] = url.replace(/^dvdepth:\/\//, '').split('/').map(Number);
  return (await fromServer(z, x, y, stop)) ?? onDevice(z, x, y);
}
