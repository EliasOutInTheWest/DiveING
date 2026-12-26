// The living part of the sea on the start page, drawn on one canvas: the waterline, light from above,
// fish that swim in schools and avoid the mouse, bubbles and tiny floating particles.
//
// Everything is measured in "scene units" (the landscape is 2000 units wide, y = 0 is the waterline and
// y grows downwards). The fish are painted once into small pictures and only copied after that, so a
// frame costs very little. If a device is still too slow, the canvas lowers its own resolution.

type Look = { top: string; belly: string; fin: string; stripe?: string };
type Fish = {
  school: number;
  ox: number;
  oy: number;
  lag: number;
  size: number;
  look: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  beat: number;
  far: number;
};
type School = { cx: number; cy: number; ax: number; ay: number; w: number; p: number };

export type SeaView = { unit: number; left: number; width: number; height: number; above: number };

const LOOKS: Look[] = [
  { top: '#ffd45e', belly: '#ff9430', fin: '#ff7a1c', stripe: '#fff6df' },
  { top: '#c9f0ff', belly: '#4f9fd6', fin: '#2f7fc0' },
  { top: '#ff9fb8', belly: '#e0487f', fin: '#b52f6d', stripe: '#ffe3ee' },
  { top: '#ffe98a', belly: '#e8b53a', fin: '#c98a12' },
];
const FRAMES = 12;

const SCHOOLS: School[] = [
  { cx: 1010, cy: 175, ax: 420, ay: 46, w: 0.115, p: 0 }, // a big silver school in open water
  { cx: 640, cy: 330, ax: 190, ay: 70, w: 0.17, p: 2 }, // orange ones along the left reef
  { cx: 1340, cy: 250, ax: 170, ay: 80, w: 0.15, p: 4 }, // yellow ones at the right reef
  { cx: 1000, cy: 455, ax: 560, ay: 46, w: 0.07, p: 1 }, // a few big ones near the bottom
];

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function paintFish(look: Look, frame: number, px: number) {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round(px * 0.62);
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(px / 100, px / 100);
  g.translate(0, 1);
  const wag = Math.sin((frame / FRAMES) * Math.PI * 2);
  // tail
  g.save();
  g.translate(32, 30);
  g.scale(0.72 + 0.28 * Math.cos((frame / FRAMES) * Math.PI * 2), 1);
  g.rotate(wag * 0.12);
  g.beginPath();
  g.moveTo(2, 0);
  g.quadraticCurveTo(-14, -6, -27, -22);
  g.quadraticCurveTo(-22, 0, -27, 22);
  g.quadraticCurveTo(-14, 6, 2, 0);
  g.fillStyle = look.fin;
  g.fill();
  g.restore();
  // fins
  g.beginPath();
  g.moveTo(42, 16);
  g.quadraticCurveTo(54, 1 + wag * 1.5, 74, 13);
  g.moveTo(46, 46);
  g.quadraticCurveTo(54, 58 - wag * 1.5, 66, 49);
  g.fillStyle = look.fin;
  g.fill();
  // body
  const body = new Path2D('M24 30 Q44 8 68 11 Q90 15 96 31 Q88 46 66 50 Q44 52 24 30 Z');
  const fill = g.createLinearGradient(0, 8, 0, 52);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(0.18, look.top);
  fill.addColorStop(1, look.belly);
  g.fillStyle = fill;
  g.fill(body);
  if (look.stripe) {
    g.save();
    g.clip(body);
    g.strokeStyle = look.stripe;
    g.lineWidth = 5;
    g.globalAlpha = 0.85;
    g.stroke(new Path2D('M74 8 Q66 30 73 54 M52 8 Q46 30 51 54'));
    g.restore();
  }
  g.beginPath();
  g.moveTo(62, 32);
  g.quadraticCurveTo(50, 34 + wag * 3, 47, 42 + wag * 3);
  g.quadraticCurveTo(60, 44, 66, 38);
  g.closePath();
  g.fillStyle = look.fin;
  g.fill();
  g.beginPath();
  g.arc(84, 27, 4.4, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.beginPath();
  g.arc(85.2, 27, 2.5, 0, 7);
  g.fillStyle = '#0b1f33';
  g.fill();
  return c;
}

function paintRay() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return c;
  const side = g.createLinearGradient(0, 0, 128, 0);
  side.addColorStop(0, 'rgba(205,245,255,0)');
  side.addColorStop(0.5, 'rgba(205,245,255,1)');
  side.addColorStop(1, 'rgba(205,245,255,0)');
  g.fillStyle = side;
  g.fillRect(0, 0, 128, 256);
  g.globalCompositeOperation = 'destination-in';
  const down = g.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, 'rgba(0,0,0,1)');
  down.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = down;
  g.fillRect(0, 0, 128, 256);
  return c;
}

function paintBubble() {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  if (!g) return c;
  const f = g.createRadialGradient(18, 16, 2, 24, 24, 21);
  f.addColorStop(0, 'rgba(255,255,255,0.75)');
  f.addColorStop(0.35, 'rgba(200,240,255,0.12)');
  f.addColorStop(0.85, 'rgba(200,240,255,0.22)');
  f.addColorStop(1, 'rgba(255,255,255,0.85)');
  g.fillStyle = f;
  g.beginPath();
  g.arc(24, 24, 21, 0, 7);
  g.fill();
  return c;
}

export function createSea(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d');
  if (!g) return null;

  const rnd = random(11);
  let view: SeaView = { unit: 1, left: 0, width: 0, height: 0, above: 46 };
  let res = 1;
  let quality = 1;
  let slow = 0;
  let sprites: HTMLCanvasElement[][] = [];
  const ray = paintRay();
  const bubble = paintBubble();
  const pointer = { x: 0, y: 0, on: false };

  const fish: Fish[] = [];
  const add = (school: number, look: number, n: number, size: number, sx: number, sy: number) => {
    for (let i = 0; i < n; i++) {
      const s = SCHOOLS[school];
      fish.push({
        school,
        look,
        ox: (rnd() - 0.5) * sx,
        oy: (rnd() - 0.5) * sy,
        lag: rnd() * 1.6,
        size: size * (0.75 + rnd() * 0.5),
        x: s.cx + (rnd() - 0.5) * s.ax * 2,
        y: s.cy + (rnd() - 0.5) * sy,
        vx: 0,
        vy: 0,
        beat: rnd() * FRAMES,
        far: rnd(),
      });
    }
  };
  add(0, 1, 34, 22, 270, 96);
  add(1, 0, 11, 32, 150, 90);
  add(2, 3, 12, 27, 160, 90);
  add(3, 2, 4, 50, 420, 70);
  fish.sort((a, b) => b.far - a.far);

  const rays = Array.from({ length: 8 }, (_, i) => ({ x: 480 + i * 150 + rnd() * 70, w: 70 + rnd() * 120, h: 300 + rnd() * 230, p: rnd() * 7, s: 0.12 + rnd() * 0.16 }));
  const dust = Array.from({ length: 70 }, () => ({ x: rnd() * 2000, y: 20 + rnd() * 560, r: 0.7 + rnd() * 1.5, p: rnd() * 7, v: 2 + rnd() * 5 }));
  const vents = [560, 905, 1395];
  const bubbles = Array.from({ length: 26 }, (_, i) => ({ v: vents[i % 3], x: 0, k: rnd(), r: 2 + rnd() * 5, s: 0.055 + rnd() * 0.05, p: rnd() * 7 }));

  function resize(next: SeaView) {
    const changed = Math.abs(next.unit - view.unit) > 0.001 || next.width !== view.width || next.height !== view.height;
    view = next;
    if (!changed && sprites.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const max = 3_000_000;
    res = Math.min(dpr, Math.sqrt(max / Math.max(1, view.width * view.height))) * quality;
    canvas.width = Math.max(1, Math.round(view.width * res));
    canvas.height = Math.max(1, Math.round(view.height * res));
    sprites = LOOKS.map((l, i) => {
      const px = Math.max(24, Math.round([44, 30, 66, 38][i] * view.unit * res * 1.1));
      return Array.from({ length: FRAMES }, (_, f) => paintFish(l, f, px));
    });
  }

  const wave = (x: number, t: number) =>
    4.6 + Math.sin(x * 0.021 + t * 0.9) * 2.2 + Math.sin(x * 0.047 - t * 1.25) * 1.3 + Math.sin(x * 0.0093 + t * 0.42) * 1.6;

  function frame(t: number, dt: number) {
    if (!g || !view.width) return;
    const k = view.unit * res;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, view.left * res, view.above * k);
    const x0 = Math.max(0, -view.left / view.unit);
    const x1 = Math.min(2000, x0 + view.width / view.unit);

    // light from above
    g.globalCompositeOperation = 'lighter';
    for (const r of rays) {
      const a = 0.055 + 0.055 * Math.sin(t * r.s * 2 + r.p);
      g.globalAlpha = Math.max(0, a);
      g.setTransform(k, 0, k * (0.26 + 0.05 * Math.sin(t * r.s + r.p)), k, view.left * res + (r.x - r.w / 2) * k, view.above * k);
      g.drawImage(ray, 0, 0, r.w, r.h);
    }
    g.setTransform(k, 0, 0, k, view.left * res, view.above * k);

    // floating particles
    g.fillStyle = '#d6f6ff';
    for (const d of dust) {
      const x = (d.x + t * d.v) % 2000;
      if (x < x0 - 5 || x > x1 + 5) continue;
      const y = d.y + Math.sin(t * 0.3 + d.p) * 9;
      g.globalAlpha = 0.16 + 0.16 * Math.sin(t * 0.8 + d.p);
      g.fillRect(x, y, d.r, d.r);
    }
    g.globalCompositeOperation = 'source-over';

    // fish
    const step = Math.min(dt, 0.05);
    for (const f of fish) {
      const s = SCHOOLS[f.school];
      const tt = t - f.lag;
      const tx = s.cx + Math.sin(tt * s.w * 1.0 + s.p) * s.ax + f.ox + Math.sin(t * 0.7 + f.oy) * 7;
      const ty = s.cy + Math.sin(tt * s.w * 2.3 + s.p) * s.ay + f.oy + Math.sin(t * 0.9 + f.ox) * 5;
      let ax = (tx - f.x) * 0.9 - f.vx * 1.5;
      let ay = (ty - f.y) * 0.9 - f.vy * 1.5;
      if (pointer.on) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 0.1) {
          const push = ((130 - d) / 130) ** 2 * 900;
          ax += (dx / d) * push;
          ay += (dy / d) * push;
        }
      }
      f.vx += ax * step;
      f.vy += ay * step;
      f.x += f.vx * step;
      f.y = Math.max(26, f.y + f.vy * step);
      const speed = Math.hypot(f.vx, f.vy);
      f.beat = (f.beat + step * (7 + speed * 0.14)) % FRAMES;
      if (f.x < x0 - 40 || f.x > x1 + 40) continue;
      const w = f.size;
      const h = w * 0.62;
      const dir = f.vx < 0 ? -1 : 1;
      const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(f.vy, Math.abs(f.vx) + 14)));
      const cos = Math.cos(tilt) * k;
      const sin = Math.sin(tilt) * k;
      g.globalAlpha = 1 - f.far * 0.42;
      g.setTransform(cos * dir, sin, -sin * dir, cos, view.left * res + f.x * k, (view.above + f.y) * k);
      g.drawImage(sprites[f.look][Math.floor(f.beat) % FRAMES], -w / 2, -h / 2, w, h);
    }
    g.setTransform(k, 0, 0, k, view.left * res, view.above * k);

    // bubbles
    for (const b of bubbles) {
      const p = (b.k + t * b.s) % 1;
      const y = 540 * (1 - p) + 8;
      const r = b.r * (0.6 + p * 0.7);
      const x = b.v + Math.sin(t * 1.4 + b.p + p * 9) * (4 + p * 10) + Math.sin(b.p) * 14;
      g.globalAlpha = Math.min(1, p * 8) * Math.min(1, (1 - p) * 12) * 0.8;
      g.drawImage(bubble, x - r, y - r, r * 2, r * 2);
    }

    // the waterline: a soft crest with a bright edge
    g.globalAlpha = 1;
    const crest = g.createLinearGradient(0, -12, 0, 20);
    crest.addColorStop(0, 'rgba(96,205,222,0.95)');
    crest.addColorStop(0.42, 'rgba(47,160,186,0.96)');
    crest.addColorStop(1, 'rgba(43,155,181,0)');
    g.beginPath();
    g.moveTo(x0, 22);
    for (let x = x0; x <= x1 + 12; x += 12) g.lineTo(x, -wave(x, t));
    g.lineTo(x1 + 12, 22);
    g.closePath();
    g.fillStyle = crest;
    g.fill();
    g.beginPath();
    for (let x = x0; x <= x1 + 12; x += 12) {
      if (x === x0) g.moveTo(x, -wave(x, t));
      else g.lineTo(x, -wave(x, t));
    }
    g.strokeStyle = 'rgba(232,252,255,0.85)';
    g.lineWidth = 1.5;
    g.stroke();

    // too slow for this device? draw with fewer pixels
    if (dt > 0.03 && dt < 0.2) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 45 && quality > 0.5) {
      quality *= 0.72;
      slow = 0;
      const v = view;
      view = { ...v, width: 0 };
      resize(v);
    }
  }

  return {
    resize,
    frame,
    wave,
    // let the schools find their formation before the first picture
    settle(t: number) {
      for (const f of fish) {
        const s = SCHOOLS[f.school];
        f.x = s.cx + Math.sin((t - f.lag) * s.w + s.p) * s.ax + f.ox;
        f.y = Math.max(26, s.cy + Math.sin((t - f.lag) * s.w * 2.3 + s.p) * s.ay + f.oy);
        f.vx = Math.cos((t - f.lag) * s.w + s.p) * s.ax * s.w;
      }
    },
    point(x: number, y: number, on: boolean) {
      pointer.x = x;
      pointer.y = y;
      pointer.on = on;
    },
  };
}
