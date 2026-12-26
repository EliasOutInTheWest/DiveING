// Groups pins that would overlap on the screen. Works in world pixels of the current zoom,
// so the groups only change when you zoom, not when you move the map.

export type PinItem = { key: string; lng: number; lat: number; color: string };
export type PinGroup = { id: string; lng: number; lat: number; items: PinItem[] };

const RADIUS = 40; // pixels
export const NO_GROUPS_FROM = 14; // from this zoom on every pin stands alone

export function groupPins(pins: PinItem[], zoom: number, alone: Set<string>): PinGroup[] {
  const size = 512 * 2 ** zoom;
  const px = (lng: number) => ((lng + 180) / 360) * size;
  const py = (lat: number) => {
    const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size;
  };
  const single = (p: PinItem): PinGroup => ({ id: p.key, lng: p.lng, lat: p.lat, items: [p] });
  if (zoom >= NO_GROUPS_FROM) return pins.map(single);

  type Cell = { x: number; y: number; n: number; items: PinItem[] };
  const grid = new Map<string, Cell[]>();
  const all: Cell[] = [];
  const out: PinGroup[] = [];
  for (const p of pins) {
    if (alone.has(p.key)) {
      out.push(single(p));
      continue;
    }
    const x = px(p.lng);
    const y = py(p.lat);
    const gx = Math.floor(x / RADIUS);
    const gy = Math.floor(y / RADIUS);
    let best: Cell | null = null;
    let bestD = RADIUS * RADIUS;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of grid.get(`${gx + i},${gy + j}`) ?? []) {
          const d = (c.x - x) ** 2 + (c.y - y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
    if (best) {
      best.items.push(p);
      best.n++;
    } else {
      const c: Cell = { x, y, n: 1, items: [p] };
      const k = `${gx},${gy}`;
      grid.set(k, [...(grid.get(k) ?? []), c]);
      all.push(c);
    }
  }
  for (const c of all) {
    if (c.items.length === 1) out.push(single(c.items[0]));
    else {
      const lng = c.items.reduce((s, p) => s + p.lng, 0) / c.items.length;
      const lat = c.items.reduce((s, p) => s + p.lat, 0) / c.items.length;
      out.push({ id: `group:${c.items[0].key}:${c.items.length}:${zoom.toFixed(1)}`, lng, lat, items: c.items });
    }
  }
  return out;
}

// The ring around the number: one part per colour, as large as its share
export function ringOf(items: PinItem[]): string {
  const count = new Map<string, number>();
  items.forEach((p) => count.set(p.color, (count.get(p.color) ?? 0) + 1));
  let at = 0;
  const parts = [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([color, n]) => {
      const from = at;
      at += (n / items.length) * 360;
      return `${color} ${from.toFixed(1)}deg ${at.toFixed(1)}deg`;
    });
  return `conic-gradient(${parts.join(',')})`;
}
