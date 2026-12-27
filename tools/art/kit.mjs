// Small drawing kit for the pictures of the start page (see draw.mjs).
// House style: flat shapes, two or three tones per thing, no outlines, no blur. The light comes from the sun.

export const f1 = (n) => Number(n.toFixed(1));

export function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const [x, y] = [rgb(a), rgb(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export class Picture {
  constructor(w, h, { up = false } = {}) {
    this.w = w;
    this.h = h;
    this.up = up; // up: y is measured from the bottom edge upwards
    this.out = [];
  }
  p([x, y]) {
    return `${f1(x)} ${f1(this.up ? this.h - y : y)}`;
  }
  add(s) {
    this.out.push(s);
    return this;
  }
  poly(pts, fill, extra = '') {
    return this.add(`<path fill="${fill}"${extra} d="M${pts.map((q) => this.p(q)).join('L')}Z"/>`);
  }
  // a soft line through all points; t = 0 straight, 1 round
  curve(pts, t = 1) {
    let d = `M${this.p(pts[0])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, c, e] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
      const k = t / 6;
      d += `C${this.p([b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k])} ${this.p([c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k])} ${this.p(c)}`;
    }
    return d;
  }
  // land: a soft top edge, straight down to the edge of the picture
  land(pts, fill, t = 1, extra = '') {
    const base = this.up ? 0 : this.h;
    return this.add(`<path fill="${fill}"${extra} d="${this.curve(pts, t)}L${this.p([pts[pts.length - 1][0], base])}L${this.p([pts[0][0], base])}Z"/>`);
  }
  blob(pts, fill, t = 1, extra = '') {
    const n = pts.length;
    let d = `M${this.p(pts[0])}`;
    for (let i = 0; i < n; i++) {
      const [a, b, c, e] = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      const k = t / 6;
      d += `C${this.p([b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k])} ${this.p([c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k])} ${this.p(c)}`;
    }
    return this.add(`<path fill="${fill}"${extra} d="${d}Z"/>`);
  }
  line(pts, stroke, width, { t = 1, dash = '', cap = 'round', opacity } = {}) {
    return this.add(
      `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity ? ` opacity="${opacity}"` : ''} d="${this.curve(pts, t)}"/>`
    );
  }
  circle(x, y, r, fill, extra = '') {
    return this.add(`<circle cx="${f1(x)}" cy="${f1(this.up ? this.h - y : y)}" r="${f1(r)}" fill="${fill}"${extra}/>`);
  }
  oval(x, y, rx, ry, fill, extra = '') {
    return this.add(`<ellipse cx="${f1(x)}" cy="${f1(this.up ? this.h - y : y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}"${extra}/>`);
  }
  bar(x, y, w, h, r, fill, extra = '') {
    return this.add(`<rect x="${f1(x)}" y="${f1(this.up ? this.h - y - h : y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(r)}" fill="${fill}"${extra}/>`);
  }
  // draw something with its own origin at x/y; inside, y always goes down
  at(x, y, s, draw, rot = 0, flip = false) {
    const inner = new Picture(0, 0);
    draw(inner);
    return this.add(`<g transform="translate(${f1(x)} ${f1(this.up ? this.h - y : y)})${rot ? ` rotate(${f1(rot)})` : ''} scale(${flip ? -Number(s.toFixed(3)) : Number(s.toFixed(3))} ${Number(s.toFixed(3))})">${inner.out.join('')}</g>`);
  }
  svg({ fit = 'none' } = {}) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" preserveAspectRatio="${fit}">${this.out.join('')}</svg>\n`;
  }
}

// ---------- things ----------

// a fir tree, h high, standing on 0/0. lit: the side the sun is on ('left' or 'right')
export function fir(h, dark, light, r, lit = 'left', trunk = '#2a1c1a') {
  const w = h * (0.21 + r() * 0.05);
  const tiers = h > 62 ? 4 : 3;
  const wob = Array.from({ length: tiers }, () => 0.92 + r() * 0.16);
  return (g) => {
    g.bar(-h * 0.028, -h * 0.12, h * 0.056, h * 0.13, 0, trunk);
    for (let i = 0; i < tiers; i++) {
      const top = -h * (0.42 + (0.58 * (i + 1)) / tiers);
      const y = -h * (0.09 + (0.64 * i) / tiers);
      const ww = w * (1 - (0.62 * i) / tiers) * wob[i];
      const s = lit === 'left' ? 1 : -1;
      // the shaded body, then the lit half with a zigzag middle
      g.add(`<path fill="${dark}" d="M0 ${f1(top)}L${f1(ww)} ${f1(y)}Q0 ${f1(y + h * 0.055)} ${f1(-ww)} ${f1(y)}Z"/>`);
      g.add(`<path fill="${light}" d="M0 ${f1(top)}L${f1(-ww * s)} ${f1(y)}Q${f1(-ww * 0.5 * s)} ${f1(y + h * 0.038)} ${f1(-ww * 0.1 * s)} ${f1(y + h * 0.026)}L${f1(-ww * 0.24 * s)} ${f1(y - (y - top) * 0.34)}L${f1(-ww * 0.02 * s)} ${f1(y - (y - top) * 0.5)}Z"/>`);
    }
  };
}

export function cloud(w, fill, belly) {
  const h = w * 0.2;
  return (g) => {
    g.add(`<path fill="${fill}" d="M${f1(-w * 0.5)} 0A${f1(h * 0.42)} ${f1(h * 0.42)} 0 0 1 ${f1(-w * 0.42)} ${f1(-h * 0.78)}A${f1(h * 0.62)} ${f1(h * 0.62)} 0 0 1 ${f1(-w * 0.2)} ${f1(-h * 1.05)}A${f1(h * 0.86)} ${f1(h * 0.86)} 0 0 1 ${f1(w * 0.13)} ${f1(-h * 1.02)}A${f1(h * 0.6)} ${f1(h * 0.6)} 0 0 1 ${f1(w * 0.35)} ${f1(-h * 0.7)}A${f1(h * 0.36)} ${f1(h * 0.36)} 0 0 1 ${f1(w * 0.5)} 0Z"/>`);
    if (belly) g.add(`<path fill="${belly}" d="M${f1(-w * 0.5)} 0A${f1(h * 0.42)} ${f1(h * 0.42)} 0 0 1 ${f1(-w * 0.51)} ${f1(-h * 0.3)}Q${f1(-w * 0.2)} ${f1(-h * 0.12)} ${f1(w * 0.05)} ${f1(-h * 0.3)}T${f1(w * 0.51)} ${f1(-h * 0.26)}A${f1(h * 0.36)} ${f1(h * 0.36)} 0 0 1 ${f1(w * 0.5)} 0Z"/>`);
  };
}

// ---------- corals, all standing on 0/0 ----------
export function staghorn(h, c, r) {
  const w = h * 0.15;
  const tip = mix(c, '#ffffff', 0.45);
  const arms = [
    [[0, 0], [0, -h * 0.5], [-h * 0.04, -h]],
    [[0, -h * 0.28], [-h * 0.3, -h * 0.42], [-h * 0.36, -h * 0.82]],
    [[0, -h * 0.4], [h * 0.26, -h * 0.5], [h * 0.34, -h * (0.86 + r() * 0.1)]],
    [[-h * 0.3, -h * 0.44], [-h * 0.52, -h * 0.5], [-h * 0.58, -h * 0.66]],
    [[h * 0.27, -h * 0.52], [h * 0.48, -h * 0.5], [h * 0.56, -h * 0.68]],
  ];
  return (g) => {
    for (const a of arms) g.line(a, c, f1(w), { t: 0.9 });
    for (const a of arms) g.circle(a[2][0], a[2][1], w * 0.34, tip);
  };
}
export function seafan(h, c) {
  const vein = mix(c, '#04202c', 0.32);
  return (g) => {
    g.add(`<path fill="${c}" d="M0 0C${f1(-h * 0.12)} ${f1(-h * 0.24)} ${f1(-h * 0.62)} ${f1(-h * 0.3)} ${f1(-h * 0.58)} ${f1(-h * 0.66)}C${f1(-h * 0.54)} ${f1(-h * 0.94)} ${f1(-h * 0.22)} ${f1(-h * 0.86)} 0 ${f1(-h)}C${f1(h * 0.24)} ${f1(-h * 0.9)} ${f1(h * 0.6)} ${f1(-h * 0.9)} ${f1(h * 0.58)} ${f1(-h * 0.58)}C${f1(h * 0.56)} ${f1(-h * 0.28)} ${f1(h * 0.12)} ${f1(-h * 0.26)} 0 0Z"/>`);
    for (const a of [-0.92, -0.5, -0.05, 0.42, 0.86]) {
      const e = [Math.sin(a) * h * 0.66, -h * 0.2 - Math.cos(a) * h * 0.62];
      g.line([[0, -h * 0.04], [Math.sin(a) * h * 0.18, -h * 0.36], e], vein, f1(h * 0.035));
    }
  };
}
export function brain(h, c) {
  const d = mix(c, '#04202c', 0.28);
  const l = mix(c, '#ffffff', 0.28);
  return (g) => {
    g.add(`<path fill="${c}" d="M${f1(-h)} 0C${f1(-h * 1.05)} ${f1(-h * 0.62)} ${f1(-h * 0.5)} ${f1(-h)} 0 ${f1(-h)}S${f1(h * 1.05)} ${f1(-h * 0.62)} ${f1(h)} 0Z"/>`);
    g.add(`<path fill="${l}" d="M${f1(-h * 0.72)} ${f1(-h * 0.56)}C${f1(-h * 0.46)} ${f1(-h * 0.98)} ${f1(h * 0.3)} ${f1(-h * 1.04)} ${f1(h * 0.62)} ${f1(-h * 0.7)}C${f1(h * 0.2)} ${f1(-h * 0.86)} ${f1(-h * 0.36)} ${f1(-h * 0.82)} ${f1(-h * 0.72)} ${f1(-h * 0.56)}Z"/>`);
    for (const k of [0.3, 0.55]) g.line([[-h * 0.8, -h * k * 0.7], [-h * 0.45, -h * k * 1.25], [-h * 0.1, -h * k], [h * 0.3, -h * k * 1.3], [h * 0.76, -h * k * 0.75]], d, f1(h * 0.075));
  };
}
export function tubes(h, c, r) {
  const d = mix(c, '#04202c', 0.42);
  const l = mix(c, '#ffffff', 0.35);
  const n = [[-0.34, 0.72], [0.36, 0.6], [0, 1]].map(([x, k]) => [x * h * 0.72, k * h * (0.92 + r() * 0.14)]);
  return (g) => {
    for (const [x, t] of n) {
      const w = h * 0.17;
      g.add(`<path fill="${c}" d="M${f1(x * 0.45 - w * 0.6)} 0L${f1(x - w)} ${f1(-t)}H${f1(x + w)}L${f1(x * 0.45 + w * 0.6)} 0Z"/>`);
      g.add(`<path fill="${d}" opacity=".5" d="M${f1(x * 0.45 + w * 0.1)} 0L${f1(x + w * 0.3)} ${f1(-t)}H${f1(x + w)}L${f1(x * 0.45 + w * 0.6)} 0Z"/>`);
      g.oval(x, -t, w, w * 0.42, l);
      g.oval(x, -t, w * 0.62, w * 0.24, d);
    }
  };
}
export function plate(h, c) {
  const d = mix(c, '#04202c', 0.4);
  const l = mix(c, '#ffffff', 0.3);
  return (g) => {
    g.poly([[-h * 0.14, 0], [-h * 0.2, -h * 0.8], [h * 0.2, -h * 0.8], [h * 0.14, 0]], d);
    for (const [y, w] of [[0.42, 1.0], [0.68, 0.78], [0.92, 0.5]]) {
      g.add(`<path fill="${c}" d="M${f1(-h * w)} ${f1(-h * y)}Q0 ${f1(-h * y + h * 0.3)} ${f1(h * w)} ${f1(-h * y)}Z"/>`);
      g.oval(0, -h * y, h * w, h * 0.075, l);
    }
  };
}
export function kelp(h, c, r, lean = 0) {
  const l = mix(c, '#d9f7a0', 0.3);
  return (g) => {
    const x = (t) => Math.sin(t * 5.4 + lean) * h * 0.04 + lean * h * 0.06 * t;
    const n = Math.max(5, Math.round(h / (18 + h * 0.045)));
    // long blades that stream upwards, with a small float at each base
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 0.2);
      const s = i % 2 ? 1 : -1;
      const L = (24 + h * 0.15) * (1.08 - t * 0.38) * (0.9 + r() * 0.2);
      const [a, b] = [x(t), -h * t];
      const [ex, ey] = [a + s * L * 0.62, b - L * 0.86];
      const w = 4 + L * 0.07;
      g.add(
        `<path fill="${s > 0 ? l : c}" d="M${f1(a)} ${f1(b)}C${f1(a + s * L * 0.3)} ${f1(b - L * 0.02)} ${f1(a + s * (L * 0.36 - w))} ${f1(b - L * 0.52)} ${f1(ex)} ${f1(ey)}C${f1(ex + s * w * 0.6)} ${f1(ey + L * 0.4)} ${f1(a + s * (L * 0.5 + w))} ${f1(b + L * 0.12)} ${f1(a)} ${f1(b)}Z"/>`
      );
      g.circle(a + s * 3, b - 1, 3.2, l);
    }
    g.line(Array.from({ length: 9 }, (_, i) => [x(i / 8), (-h * i) / 8]), mix(c, '#04202c', 0.2), f1(Math.max(3, h * 0.015)));
  };
}
export function star(s, c) {
  return (g) => {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const q = i % 2 ? s * 0.45 : s;
      p.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    g.blob(p, c, 0.7);
  };
}
