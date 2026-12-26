import { contours } from 'd3-contour';

// The island of the start page. The same terrain is shown twice: as a 3D relief model in the hero
// and as a flat chart further down, so both always match. It is made up, not a real place.
//
// World: x from -10 (west) to 10 (east), z from -10 (north) to 10 (south, towards the viewer).
// Height is counted in steps: 0 = sea level, 1 step on land = 100 m, 1 step under water = 10 m.

export const SIZE = 20;
export const MIN_LEVEL = -6;
export const MAX_LEVEL = 11;

const g = (x: number, z: number, cx: number, cz: number, sx: number, sz = sx) => Math.exp(-(((x - cx) / sx) ** 2 + ((z - cz) / sz) ** 2));
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// where the shore runs (z), with a cove for the kayaks in the east
function shore(x: number) {
  return 2.6 + 1.1 * Math.sin(0.42 * x + 0.6) + 0.45 * Math.sin(1.35 * x + 1.1) - 4.4 * g(x, 0, 5.2, 0, 1.9, 1);
}

export function heightAt(x: number, z: number): number {
  const d = shore(x) - z; // > 0 on land
  const wobble = 0.3 * Math.sin(1.9 * x + 0.7 * z) + 0.25 * Math.sin(1.3 * z - 1.1 * x + 2) + 0.15 * Math.sin(3.1 * x) * Math.cos(2.7 * z);
  if (d <= 0) {
    // the sea floor: a shallow shelf, a reef, then the drop
    const out = -d;
    const reef = 2.4 * g(x, z, -3.2, 6.6, 1.5, 1.1);
    const base = -0.95 * out - 0.07 * out * out;
    return Math.max(MIN_LEVEL - 0.6, Math.min(-0.5 * out, base + reef + wobble * 0.7 * smooth(0, 1.5, out)));
  }
  const inland = smooth(0, 3.5, d) * 1.5 + 0.25;
  const summit = 9.6 * g(x, z, -4.2, -5.2, 2.7, 2.5) + 2.2 * g(x, z, -6.6, -3.2, 2.2);
  // the crag: a plateau that breaks off steeply to the south
  const crag = 6.6 * g(x, z, 4.4, -7, 2.9, 2.6) * smooth(-3.5, -4.5, z);
  const ridge = 2.8 * g(x, z, 0.4, -5.2, 2.6, 1.5);
  const hill = 1.9 * g(x, z, 8.2, -1.4, 1.7, 2.2);
  const v = inland + (summit + crag + ridge + hill) * smooth(0, 2.6, d) + wobble * smooth(0, 1.5, d);
  return Math.min(0.8 * d + 0.5 * d * d, Math.max(0.12, v));
}

export type Band = { level: number; polygons: [number, number][][][] }; // polygon > ring > [x, z]

// For every step the area that is at least that high, in world coordinates
export function bands(n: number): Band[] {
  const values = new Array<number>(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) values[j * n + i] = heightAt(((i + 0.5) / n - 0.5) * SIZE, ((j + 0.5) / n - 0.5) * SIZE);
  const levels: number[] = [];
  for (let l = MIN_LEVEL; l <= MAX_LEVEL; l++) levels.push(l);
  const make = contours().size([n, n]).smooth(true);
  return levels
    .map((level) => ({
      level,
      polygons: make.contour(values, level === 0 ? 0 : level - 0.0001).coordinates.map((poly) => poly.map((ring) => ring.map(([a, b]) => [(a / n - 0.5) * SIZE, (b / n - 0.5) * SIZE] as [number, number]))),
    }))
    .filter((b) => b.polygons.length > 0);
}

// chart colours, deep to high
export const LEVEL_COLORS: Record<number, string> = {
  [-6]: '#1f6f98',
  [-5]: '#2f86ae',
  [-4]: '#4b9fc3',
  [-3]: '#6fb7d4',
  [-2]: '#97cee2',
  [-1]: '#bfe3ee',
  0: '#f8e3a3',
  1: '#d3dc9a',
  2: '#b4cf8d',
  3: '#94bd7c',
  4: '#7cab6d',
  5: '#a9b57a',
  6: '#cdb87f',
  7: '#c9a26d',
  8: '#b98a5d',
  9: '#d8c3ae',
  10: '#efe7dd',
  11: '#ffffff',
};

// the six places
export const PLACES: Record<string, { x: number; z: number; name: string; note: string }> = {
  diving: { x: -3.2, z: 6.6, name: 'Easy Reef', note: '12 m deep' },
  hiking: { x: -4.2, z: -5.2, name: 'Summit Trail', note: '1,000 m high' },
  camping: { x: -7.4, z: 0.6, name: 'Pine Camp', note: 'by the shore' },
  biking: { x: 0.6, z: -3.4, name: 'Ridge Loop', note: 'a flowing descent' },
  climbing: { x: 4.3, z: -4.3, name: 'Granite Crag', note: 'a south-facing wall' },
  paddling: { x: 5.2, z: 1.2, name: 'Calm Bay', note: 'sheltered water' },
};

export const TRAIL: [number, number][] = [[-7, 0.9], [-7.6, -0.6], [-6.6, -1.6], [-7.6, -2.8], [-6.2, -3.4], [-6.4, -4.8], [-5, -4.2], [-4.2, -5.2]];
export const BIKE_LOOP: [number, number][] = [[-1.6, -2.3], [-0.9, -3.7], [0.4, -4.4], [1.9, -3.9], [2.5, -2.5], [1.6, -1.2], [0.2, -0.9], [-1.1, -1.2]];
export const BOAT_ROUTE: [number, number][] = [[1.6, 3.4], [1.5, 5], [0.4, 6.6], [-1.4, 7], [-3.2, 6.6]];
