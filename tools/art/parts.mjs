// Things that several of the big pictures (1200 x 1000) use.
import { fir } from './kit.mjs';

export const W = 1200;
export const H = 1000;
export const bands = (g, list) => list.forEach(([y, c]) => g.bar(0, y, W, H - y, 0, c));
export const wavy = (y, a, n, p = 0) => Array.from({ length: 25 }, (_, i) => [i * 50, y + Math.sin((i / 24) * Math.PI * 2 * n + p) * a]);
export const cloud = (g, x, y, w, c) => {
  g.bar(x, y, w, w * 0.07, w * 0.035, c);
  g.bar(x + w * 0.16, y - w * 0.055, w * 0.5, w * 0.07, w * 0.035, c);
  g.bar(x + w * 0.34, y - w * 0.105, w * 0.2, w * 0.07, w * 0.035, c);
  g.bar(x + w * 0.3, y + w * 0.05, w * 0.52, w * 0.045, w * 0.022, c);
};
export const birds = (g, list, c) => list.forEach(([x, y, s]) => g.add(`<path fill="none" stroke="${c}" stroke-width="${3.2 * s}" stroke-linecap="round" d="M${x - 15 * s} ${y - 5 * s}Q${x - 6 * s} ${y - 9 * s} ${x} ${y}Q${x + 6 * s} ${y - 9 * s} ${x + 15 * s} ${y - 5 * s}"/>`));
// a mountain from its outline; ridge = the line between the lit and the shaded side
export const mountain = (g, left, top, ridge, right, light, dark) => {
  g.poly([...left, top, ...ridge], light);
  g.poly([top, ...right, ...ridge.slice().reverse()], dark);
};
export const firs = (g, list, dark, light, r, lit) => list.sort((a, b) => a[1] - b[1]).forEach(([x, y, h]) => g.at(x, y, 1, fir(h, dark, light, r, lit, '#2a1c1a')));
// round trees of a park
export const tree = (g, x, y, s, dark, light, trunk = '#7a5236') =>
  g.at(x, y, s, (p) => {
    p.bar(-7, -40, 14, 46, 3, trunk);
    p.circle(0, -92, 52, dark);
    p.circle(-32, -66, 34, dark);
    p.circle(34, -68, 36, dark);
    p.circle(-14, -104, 36, light);
    p.circle(-34, -72, 20, light);
    p.circle(12, -84, 14, light);
  });
export const palm = (g, x, y, s, flip = false, c = ['#1f7a5a', '#2c9a6c', '#7a3f22', '#5f2f18']) =>
  g.at(x, y, s, (p) => {
    p.add(`<path fill="${c[2]}" d="M-14 0Q-20 -190 38 -360L56 -354Q14 -190 18 0Z"/>`);
    p.add(`<path fill="${c[3]}" d="M4 0Q2 -190 46 -357L56 -354Q14 -190 18 0Z"/>`);
    for (const [a, k] of [[-168, 0], [-128, 1], [-74, 0], [-24, 1], [22, 0], [160, 1]])
      p.add(`<path fill="${c[k]}" transform="translate(47 -356) rotate(${a})" d="M0 0Q70 -46 170 6Q150 4 140 14Q120 4 110 18Q90 6 78 20Q58 6 46 16Q24 6 0 0Z"/>`);
    p.circle(38, -344, 11, '#b5672f');
    p.circle(58, -340, 11, '#93501f');
  }, 0, flip);
// a floor seen by an eye that is h high: X to the side, Z away from us, Y up; f = zoom, cx/hy = where the eye looks
export const floor = ({ cx, hy, f, h }) => (X, Z, Y = 0) => [cx + (f * X) / Z, hy + (f * (h - Y)) / Z];
