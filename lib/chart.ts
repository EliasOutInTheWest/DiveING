import { bands, BIKE_LOOP, BOAT_ROUTE, heightAt, LEVEL_COLORS, SIZE, TRAIL } from '@/lib/island';

// The island as a flat chart: ready-made SVG paths (view box -10 -10 20 20). Calculated when the page is built.
const f = (n: number) => String(Math.round(n * 100) / 100);

export type ChartBand = { level: number; color: string; d: string };

export function chartBands(): ChartBand[] {
  return bands(84).map((b) => ({
    level: b.level,
    color: LEVEL_COLORS[b.level],
    d: b.polygons
      .map((poly) =>
        poly
          .map((ring) => {
            // leave out points that are almost on the line between their neighbours
            const pts = ring.filter((p, i) => {
              if (i === 0 || i === ring.length - 1) return true;
              const a = ring[i - 1];
              const c = ring[i + 1];
              return Math.abs((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0])) > 0.0022;
            });
            return `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
          })
          .join('')
      )
      .join(''),
  }));
}

// A smooth line through points (Catmull-Rom as Bezier)
export function smoothPath(p: [number, number][], closed = false) {
  const n = p.length;
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

export const chartRoutes = { trail: smoothPath(TRAIL), bike: smoothPath(BIKE_LOOP, true), boat: smoothPath(BOAT_ROUTE) };

// Depth numbers in the sea, like the soundings on a real chart
export function soundings() {
  const out: { x: number; z: number; m: number }[] = [];
  for (let z = -9; z < 9.6; z += 1.35)
    for (let x = -9.2; x < 9.6; x += 1.75) {
      const px = x + Math.sin(z * 5) * 0.4;
      const h = heightAt(px, z);
      if (h < -0.5 && Math.abs(px) < SIZE / 2 - 0.4) out.push({ x: Number(px.toFixed(2)), z: Number(z.toFixed(2)), m: Math.round(-h * 10) });
    }
  return out;
}
