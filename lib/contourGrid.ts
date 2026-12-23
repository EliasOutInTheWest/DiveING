// Contour lines from a grid of depths (marching squares), joined into long lines and lightly smoothed.
// Grid: row 0 = north. depth[] in metres (positive down), NaN = no data.

export type Line = { level: number; pts: [number, number][] }; // pts in grid coordinates (x = column, y = row, cell centres at +0.5)

export function contourLines(depth: Float32Array, w: number, h: number, levels: number[]): Line[] {
  const out: Line[] = [];
  const at = (x: number, y: number) => depth[y * w + x];
  for (const L of levels) {
    // each segment endpoint sits on a grid edge: id = kind(0 horizontal, 1 vertical) + position
    const segs: { a: number; b: number }[] = [];
    const pos = new Map<number, [number, number]>();
    const edgeH = (x: number, y: number, t: number) => {
      const id = (y * w + x) * 2;
      pos.set(id, [x + t, y]);
      return id;
    };
    const edgeV = (x: number, y: number, t: number) => {
      const id = (y * w + x) * 2 + 1;
      pos.set(id, [x, y + t]);
      return id;
    };
    for (let y = 0; y < h - 1; y++) {
      for (let x = 0; x < w - 1; x++) {
        const a = at(x, y); // top-left
        const b = at(x + 1, y); // top-right
        const c = at(x + 1, y + 1); // bottom-right
        const d = at(x, y + 1); // bottom-left
        if (a !== a || b !== b || c !== c || d !== d) continue; // no data
        const code = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (c >= L ? 2 : 0) | (d >= L ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const tT = () => edgeH(x, y, (L - a) / (b - a));
        const tB = () => edgeH(x, y + 1, (L - d) / (c - d));
        const tL = () => edgeV(x, y, (L - a) / (d - a));
        const tR = () => edgeV(x + 1, y, (L - b) / (c - b));
        const push = (p: number, q: number) => segs.push({ a: p, b: q });
        switch (code) {
          case 1: case 14: push(tL(), tB()); break;
          case 2: case 13: push(tB(), tR()); break;
          case 3: case 12: push(tL(), tR()); break;
          case 4: case 11: push(tT(), tR()); break;
          case 6: case 9: push(tT(), tB()); break;
          case 7: case 8: push(tL(), tT()); break;
          case 5: case 10: {
            const mid = (a + b + c + d) / 4 >= L;
            if ((code === 5) === mid) { push(tL(), tT()); push(tB(), tR()); } else { push(tL(), tB()); push(tT(), tR()); }
            break;
          }
        }
      }
    }
    // join the segments to polylines
    const adj = new Map<number, number[]>();
    segs.forEach((s, i) => {
      (adj.get(s.a) ?? adj.set(s.a, []).get(s.a)!).push(i);
      (adj.get(s.b) ?? adj.set(s.b, []).get(s.b)!).push(i);
    });
    const used = new Uint8Array(segs.length);
    const walk = (startSeg: number, from: number): number[] => {
      const ids: number[] = [];
      let cur = startSeg;
      let node = from;
      while (cur >= 0 && !used[cur]) {
        used[cur] = 1;
        const s = segs[cur];
        node = s.a === node ? s.b : s.a;
        ids.push(node);
        cur = (adj.get(node) ?? []).find((j) => !used[j]) ?? -1;
      }
      return ids;
    };
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      const s = segs[i];
      const forward = walk(i, s.a); // from a through b onwards
      // the walk marked i used; extend the other way from a
      const backward = (() => {
        const ids: number[] = [];
        let node = s.a;
        let cur = (adj.get(node) ?? []).find((j) => !used[j]) ?? -1;
        while (cur >= 0 && !used[cur]) {
          used[cur] = 1;
          const t = segs[cur];
          node = t.a === node ? t.b : t.a;
          ids.push(node);
          cur = (adj.get(node) ?? []).find((j) => !used[j]) ?? -1;
        }
        return ids;
      })();
      const chain = [...backward.reverse(), s.a, ...forward];
      const pts = chain.map((id) => pos.get(id)!);
      if (pts.length >= 3) out.push({ level: L, pts: smooth(pts) });
    }
  }
  return out;
}

// one round of corner cutting (keeps the end points)
function smooth(p: [number, number][]): [number, number][] {
  const closed = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1];
  const r: [number, number][] = closed ? [] : [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[i + 1];
    r.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1], [0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
  }
  if (closed) r.push(r[0]);
  else r.push(p[p.length - 1]);
  return r;
}
