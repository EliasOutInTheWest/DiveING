// More worlds: volleyball, basketball, soccer, baseball, table tennis. 1200 x 1000, y goes down.
import { Picture, f1, random } from './kit.mjs';
import { H, W, bands, birds, cloud, floor, palm, tree, wavy } from './parts.mjs';

const FIT = { fit: 'xMidYMid slice' };
let ids = 0;
// draws inside a circle
const ball = (g, x, y, rad, base, shade, draw, rot = 0) => {
  const id = `b${++ids}`;
  g.add(`<clipPath id="${id}"><circle cx="0" cy="0" r="${rad}"/></clipPath>`);
  g.at(x, y, 1, (p) => {
    p.add(`<g clip-path="url(#${id})">`);
    p.circle(0, 0, rad, base);
    p.at(0, 0, 1, draw, rot);
    if (shade) p.add(`<path fill="${shade}" opacity=".16" d="M${-rad} 0A${rad} ${rad} 0 0 0 ${rad} 0L${rad} ${-rad * 0.2}Q${rad * 0.5} ${rad * 0.72} ${-rad * 0.3} ${rad * 0.6}Q${-rad * 0.8} ${rad * 0.5} ${-rad} 0Z"/>`);
    p.add('</g>');
  });
};
// a net between four corners (left top, right top, right bottom, left bottom)
const mesh = (g, [a, b, c, d], nx, ny, col, w, opacity = 1) => {
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  let s = '';
  for (let i = 0; i <= nx; i++) {
    const [p, q] = [mix(a, b, i / nx), mix(d, c, i / nx)];
    s += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`;
  }
  for (let i = 0; i <= ny; i++) {
    const [p, q] = [mix(a, d, i / ny), mix(b, c, i / ny)];
    s += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`;
  }
  g.add(`<path fill="none" stroke="${col}" stroke-width="${w}" opacity="${opacity}" d="${s}"/>`);
};

export function volleyball() {
  const g = new Picture(W, H);
  const r = random(21);
  bands(g, [[0, '#ff9f8a'], [120, '#ffb399'], [240, '#ffcaa8'], [350, '#ffe1bd']]);
  g.circle(840, 420, 170, '#fff3d9', ' opacity=".55"');
  g.circle(840, 420, 104, '#fff0c4');
  cloud(g, 430, 130, 300, '#ffd9c4');
  cloud(g, 60, 220, 200, '#ffceb8');
  birds(g, [[620, 250, 1], [668, 276, 0.8]], '#b04a57');
  g.poly([[0, 470], [90, 400], [180, 430], [260, 390], [380, 470]], '#d9798a');
  g.bar(0, 464, W, 70, 0, '#2fb0b8');
  g.bar(0, 464, W, 8, 0, '#8fe0dc');
  g.bar(0, 510, W, 70, 0, '#1f959f');
  for (let i = 0; i < 10; i++) g.bar(840 - (180 - i * 12) / 2 + (r() - 0.5) * 24, 472 + i * 9, 180 - i * 12, 5, 2.5, '#fff0c4', ' opacity=".85"');
  g.land([[0, 566], [200, 556], [420, 570], [700, 554], [960, 568], [1200, 556]], '#ffffff');
  g.land([[0, 578], [220, 566], [440, 580], [700, 565], [960, 580], [1200, 568]], '#f7d492');
  g.land([[0, 690], [300, 674], [640, 700], [940, 676], [1200, 696]], '#f0c476');
  g.land([[0, 880], [260, 862], [600, 890], [900, 866], [1200, 880]], '#e3b062');
  palm(g, 1136, 640, 1.14, true, ['#1b7a66', '#28987a', '#8a4a2a', '#6d3820']);
  palm(g, 1066, 612, 0.82, false, ['#1b7a66', '#28987a', '#8a4a2a', '#6d3820']);
  // the court with its ribbon
  const line = (a, b, w) => g.line([a, b], '#2f6fd0', w, { t: 0 });
  line([210, 640], [930, 620], 6);
  line([210, 640], [-60, 900], 10);
  line([930, 620], [1260, 860], 10);
  // the net
  const [lt, rt, rb, lb] = [[96, 356], [1010, 392], [1010, 494], [96, 494]];
  g.oval(100, 826, 70, 12, '#d9a250', ' opacity=".8"');
  g.oval(1012, 712, 46, 8, '#d9a250', ' opacity=".8"');
  mesh(g, [lt, rt, rb, lb], 34, 5, '#ffffff', 3.4, 0.9);
  g.poly([[lt[0], lt[1] - 9], [rt[0], rt[1] - 7], [rt[0], rt[1] + 9], [lt[0], lt[1] + 13]], '#ffffff');
  g.poly([[lb[0], lb[1] - 6], [rb[0], rb[1] - 5], [rb[0], rb[1] + 5], [lb[0], lb[1] + 7]], '#2f6fd0');
  g.bar(80, 330, 30, 496, 8, '#e2574c');
  g.bar(96, 330, 14, 496, 6, '#b93f3a');
  g.bar(1002, 372, 20, 340, 6, '#e2574c');
  g.bar(1013, 372, 9, 340, 4, '#b93f3a');
  for (const x of [230, 900]) g.line([[x, 300], [x, 500]], '#e2574c', 7, { t: 0 });
  // the ball
  g.oval(676, 890, 160, 20, '#c98f45', ' opacity=".75"');
  ball(g, 672, 652, 164, '#ffd23f', '#6b2a12', (p) => {
    for (const k of [0, 120, 240]) p.at(0, 0, 1, (q) => {
      q.add('<path fill="#ffffff" d="M0 0Q-10 -100 -120 -190H40Q60 -90 0 0Z"/>');
      q.add('<path fill="#2f8fe0" d="M0 0Q-6 -92 -66 -190H-10Q34 -96 0 0Z"/>');
      q.add('<path fill="none" stroke="#1c4f94" stroke-width="6" d="M0 0Q-10 -100 -120 -190M0 0Q-6 -92 -66 -190M0 0Q34 -96 -10 -190M0 0Q60 -90 40 -190"/>');
    }, k);
  }, 18);
  // footprints, a shell and a star
  for (const [x, y] of [[250, 930], [310, 900], [370, 950], [430, 920]]) g.oval(x, y, 20, 8, '#c98f45', ' opacity=".6"');
  g.at(900, 900, 1.3, (p) => {
    p.add('<path fill="#ff8f8a" d="M0 14Q-46 -10 -34 -36Q0 -64 34 -36Q46 -10 0 14Z"/>');
    for (const x of [-20, -8, 8, 20]) p.line([[0, 10], [x, -40]], '#d9646a', 4, { t: 0 });
  }, -14);
  return g.svg(FIT);
}

export function basketball() {
  const g = new Picture(W, H);
  const r = random(33);
  bands(g, [[0, '#5fd0c4'], [120, '#7bdccb'], [240, '#a0e6d2'], [350, '#c9f1de']]);
  g.circle(300, 210, 120, '#ffffff', ' opacity=".4"');
  g.circle(300, 210, 70, '#fff4c9');
  cloud(g, 430, 130, 260, '#f2fffb');
  const house = (x, y, w, c, d) => {
    g.bar(x, y, w, 620 - y, 0, c);
    g.bar(x + w * 0.72, y, w * 0.28, 620 - y, 0, d);
    for (let i = 0; i < Math.floor((w * 0.66) / 40); i++) for (let k = 0; k < Math.floor((560 - y) / 52); k++) g.bar(x + 16 + i * 40, y + 24 + k * 52, 22, 28, 2, r() < 0.3 ? '#ffe9a8' : '#ffffff', ' opacity=".85"');
  };
  house(-20, 330, 190, '#ef8f6a', '#d97452');
  house(170, 400, 150, '#f6c069', '#e0a24c');
  house(320, 300, 170, '#e0705c', '#c45a49');
  house(490, 430, 180, '#f3a978', '#dd8d5c');
  tree(g, 560, 610, 1, '#2f9a78', '#54ba93');
  tree(g, 90, 610, 1.1, '#2f9a78', '#54ba93');
  // fence
  g.bar(0, 470, W, 9, 0, '#2c5f6b');
  mesh(g, [[0, 474], [1200, 474], [1200, 620], [0, 620]], 70, 9, '#2c5f6b', 2, 0.35);
  for (let i = 0; i < 7; i++) g.bar(20 + i * 190, 462, 10, 164, 3, '#2c5f6b');
  // the court
  g.bar(0, 616, W, 400, 0, '#e2703f');
  g.poly([[0, 616], [1200, 616], [1200, 640], [0, 646]], '#c95c30');
  g.poly([[640, 640], [980, 640], [1180, 1010], [380, 1010]], '#2a8f97');
  g.poly([[640, 640], [980, 640], [990, 660], [628, 660]], '#22787f');
  for (const [a, b] of [[[640, 640], [380, 1010]], [[980, 640], [1180, 1010]]]) g.poly([[a[0] - 3, a[1]], [a[0] + 3, a[1]], [b[0] + 9, b[1]], [b[0] - 9, b[1]]], '#fff3e2');
  g.line([[0, 660], [1200, 648]], '#fff3e2', 7, { t: 0 });
  g.add('<path fill="none" stroke="#fff3e2" stroke-width="11" d="M-20 940Q210 700 560 700"/>');
  g.oval(782, 890, 170, 52, 'none', ' stroke="#fff3e2" stroke-width="10"');
  // the basket on the right
  g.oval(1070, 762, 96, 15, '#b84f27', ' opacity=".8"');
  g.bar(1052, 250, 36, 512, 8, '#26424f');
  g.bar(1072, 250, 16, 512, 6, '#1a313c');
  g.poly([[1070, 284], [908, 250], [908, 284], [1070, 330]], '#26424f');
  g.poly([[724, 96], [952, 74], [952, 352], [724, 330]], '#ffffff');
  g.poly([[952, 74], [976, 82], [976, 346], [952, 352]], '#cfe3e4');
  g.add('<path fill="none" stroke="#e5484d" stroke-width="13" stroke-linejoin="round" d="M736 110L940 90V338L736 318Z"/>');
  g.add('<path fill="none" stroke="#e5484d" stroke-width="11" stroke-linejoin="round" d="M788 200L886 192V288L788 282Z"/>');
  // net and rim
  const hoop = (k) => {
    let s = '';
    for (let i = 0; i <= 8; i++) {
      const t = (i / 8) * 2 - 1;
      s += `M${f1(796 + t * 92)} 316L${f1(796 + (t + k * 0.25) * 74)} 366L${f1(796 + t * 60)} 410L${f1(796 + (t + k * 0.25) * 52)} 452`;
    }
    return s;
  };
  g.add(`<path fill="none" stroke="#ffffff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" d="${hoop(1)}${hoop(-1)}"/>`);
  g.oval(796, 312, 96, 21, 'none', ' stroke="#ff6a3d" stroke-width="15"');
  // the ball flies in
  g.add('<path fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-dasharray="4 30" opacity=".95" d="M196 860Q250 560 390 420"/>');
  ball(g, 510, 366, 122, '#f58a2e', '#5b1f08', (p) => {
    p.add('<path fill="none" stroke="#5b2a12" stroke-width="8" d="M-130 0H130M0 -130V130M-92 -100Q-20 0 -92 100M92 -100Q20 0 92 100"/>');
  }, 24);
  return g.svg(FIT);
}

export function soccer() {
  const g = new Picture(W, H);
  const r = random(47);
  bands(g, [[0, '#14506b'], [110, '#1d6a82'], [220, '#2f8797'], [320, '#57aaa6']]);
  // the stands
  g.poly([[0, 330], [1200, 290], [1200, 500], [0, 500]], '#0f3f58');
  for (let k = 0; k < 6; k++) for (let i = 0; i < 48; i++) {
    const x = i * 26 + (k % 2) * 13;
    g.circle(x, 352 + k * 22 - x * 0.03, 6.5, ['#ffcf4d', '#ff7a5c', '#e8f6f0', '#5fd0c4', '#2b708a', '#2b708a'][Math.floor(r() * 6)]);
  }
  g.poly([[0, 300], [1200, 258], [1200, 288], [0, 332]], '#e8f6f0');
  // floodlights
  for (const [x, y] of [[180, 90], [1040, 60]]) {
    g.bar(x - 6, y + 40, 12, 260, 3, '#0c3247');
    g.poly([[x - 60, y + 44], [x + 60, y + 44], [x + 260, 520], [x - 260, 520]], '#fff7cf', ' opacity=".12"');
    g.bar(x - 66, y - 16, 132, 62, 7, '#0c3247');
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) g.circle(x - 45 + i * 30, y + 1 + k * 28, 11, '#fff7cf');
  }
  // boards at the side of the pitch
  for (let i = 0; i < 6; i++) g.bar(i * 210 - 20, 476, 206, 46, 0, ['#ffcf4d', '#e8f6f0', '#ff7a5c'][i % 3]);
  // the pitch
  g.bar(0, 520, W, 490, 0, '#3fa65a');
  const y = [520, 548, 586, 640, 716, 822, 1010];
  for (let i = 0; i < 6; i += 2) g.bar(0, y[i], W, y[i + 1] - y[i], 0, '#4db868');
  // the goal
  const [a, b, c, d] = [[330, 262], [1010, 262], [1010, 588], [330, 588]];
  const back = [[392, 316], [948, 316], [948, 548], [392, 548]];
  mesh(g, back, 24, 11, '#ffffff', 2.6, 0.75);
  mesh(g, [a, back[0], back[3], d], 4, 11, '#ffffff', 2.6, 0.75);
  mesh(g, [back[1], b, c, back[2]], 4, 11, '#ffffff', 2.6, 0.75);
  mesh(g, [a, b, back[1], back[0]], 24, 3, '#ffffff', 2.6, 0.75);
  g.line([[0, 590], [1200, 590]], '#ffffff', 9, { t: 0 });
  g.bar(316, 250, 708, 24, 5, '#ffffff');
  g.bar(316, 250, 24, 344, 5, '#ffffff');
  g.bar(1000, 250, 24, 344, 5, '#ffffff');
  g.bar(316, 266, 708, 8, 0, '#cfe3dc');
  g.bar(332, 262, 8, 332, 0, '#cfe3dc');
  g.bar(1016, 262, 8, 332, 0, '#cfe3dc');
  // lines of the box
  g.poly([[160, 592], [170, 592], [70, 694], [56, 694]], '#ffffff');
  g.poly([[1170, 592], [1180, 592], [1300, 694], [1284, 694]], '#ffffff');
  g.bar(56, 690, 1240, 11, 0, '#ffffff');
  g.add('<path fill="none" stroke="#ffffff" stroke-width="14" d="M410 698Q660 830 930 698"/>');
  // the ball in front
  g.oval(712, 906, 166, 22, '#2c7d42');
  const pent = (p, x, y0, s, rot, sx = 1) => {
    const pts = [0, 1, 2, 3, 4].map((i) => {
      const t = ((rot + i * 72 - 90) * Math.PI) / 180;
      return [x + Math.cos(t) * s * sx, y0 + Math.sin(t) * s];
    });
    p.poly(pts, '#17324a');
    return pts;
  };
  ball(g, 708, 760, 154, '#ffffff', '#17324a', (p) => {
    const q = pent(p, 0, 0, 56, 0);
    q.forEach(([x, y0], i) => {
      const t = ((i * 72 - 90) * Math.PI) / 180;
      const [ux, uy] = [Math.cos(t), Math.sin(t)];
      p.line([[x, y0], [ux * 104, uy * 104]], '#17324a', 7, { t: 0 });
      const o = [];
      for (const s of [-1, 1]) {
        const e = [ux * 104 + -uy * 46 * s, uy * 104 + ux * 46 * s];
        p.line([[ux * 104, uy * 104], [ux * 122 + -uy * 48 * s, uy * 122 + ux * 48 * s]], '#17324a', 7, { t: 0 });
        o.push(e);
      }
      const t2 = ((i * 72 - 54) * Math.PI) / 180;
      const [vx, vy] = [Math.cos(t2), Math.sin(t2)];
      p.poly([[vx * 122, vy * 122], [vx * 138 - vy * 44, vy * 138 + vx * 44], [vx * 175 - vy * 34, vy * 175 + vx * 34], [vx * 175 + vy * 34, vy * 175 - vx * 34], [vx * 138 + vy * 44, vy * 138 - vx * 44]], '#17324a');
    });
  }, 14);
  for (let i = 0; i < 22; i++) {
    const x = r() * W;
    const y0 = 880 + r() * 110;
    if (x > 530 && x < 890 && y0 < 940) continue;
    g.line([[x, y0], [x - 7, y0 - 20]], '#2c7d42', 6);
    g.line([[x + 7, y0], [x + 14, y0 - 24]], '#2c7d42', 6);
  }
  return g.svg(FIT);
}

export function baseball() {
  const g = new Picture(W, H);
  const r = random(59);
  bands(g, [[0, '#8fd3f0'], [120, '#a9def3'], [240, '#c5e9f5'], [340, '#e0f4f5']]);
  g.circle(960, 170, 112, '#ffffff', ' opacity=".5"');
  g.circle(960, 170, 66, '#fff3c0');
  cloud(g, 120, 130, 320, '#ffffff');
  cloud(g, 560, 210, 230, '#f4fbfd');
  for (let i = 0; i < 15; i++) tree(g, i * 88 + r() * 24, 452, 0.86 + r() * 0.3, '#3b8a5a', '#5aa870');
  // the outfield wall with the scoreboard
  g.at(300, 420, 1, (p) => {
    p.bar(-150, -196, 300, 176, 8, '#1f4d44');
    p.bar(-138, -184, 276, 152, 5, '#2a6357');
    p.bar(-118, -22, 14, 70, 0, '#1f4d44');
    p.bar(104, -22, 14, 70, 0, '#1f4d44');
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) {
      p.bar(-124 + i * 42, -164 + k * 62, 34, 46, 4, '#173c35');
      if ((i * 3 + k * 5) % 4) p.bar(-114 + i * 42, -154 + k * 62, 14, 26, 6, 'none', ' stroke="#ffe08a" stroke-width="5"');
      else p.bar(-110 + i * 42, -154 + k * 62, 6, 26, 2, '#ffe08a');
    }
  });
  g.bar(0, 430, W, 70, 0, '#1f6a55');
  g.bar(0, 430, W, 11, 0, '#ffd45a');
  // the field
  g.bar(0, 498, W, 512, 0, '#6cbb52');
  for (let i = 0; i < 8; i++) if (i % 2) g.poly([[600 + (i - 4) * 90, 498], [600 + (i - 3) * 90, 498], [600 + (i - 3) * 330, 1010], [600 + (i - 4) * 330, 1010]], '#7cc85f');
  g.add('<path fill="#d98a53" d="M-60 1010Q60 640 600 560Q1140 640 1260 1010Z"/>');
  g.add('<path fill="#6cbb52" d="M600 612Q840 660 960 742Q800 850 600 900Q400 850 240 742Q360 660 600 612Z"/>');
  g.add('<path fill="#7cc85f" d="M600 612Q700 634 780 658L520 878Q460 862 400 838L680 632Q640 620 600 612Z"/>');
  g.oval(600, 726, 118, 34, '#c4743e');
  g.oval(600, 718, 110, 30, '#e39b64');
  g.bar(576, 706, 48, 11, 3, '#ffffff');
  const base = (x, y, s) => {
    g.poly([[x, y - 18 * s], [x + 44 * s, y], [x, y + 18 * s], [x - 44 * s, y]], '#ffffff');
    g.poly([[x - 44 * s, y], [x, y + 18 * s], [x + 44 * s, y], [x + 44 * s, y + 8 * s], [x, y + 27 * s], [x - 44 * s, y + 8 * s]], '#d9dfe2');
  };
  base(600, 596, 0.72);
  base(236, 742, 1);
  base(964, 742, 1);
  g.poly([[-20, 880], [-20, 866], [232, 754], [240, 760]], '#ffffff');
  g.poly([[1220, 880], [1220, 866], [968, 754], [960, 760]], '#ffffff');
  // glove, bat and ball in front
  g.oval(820, 962, 370, 26, '#b86a38', ' opacity=".75"');
  g.at(590, 836, 1.22, (p) => {
    p.add('<path fill="#6e3418" d="M-96 86Q-150 10 -126 -52Q-108 -88 -78 -70Q-92 -140 -54 -148Q-24 -150 -22 -104Q-10 -164 28 -158Q58 -150 48 -100Q70 -140 100 -120Q126 -98 100 -40Q104 40 62 90Q-10 122 -96 86Z"/>');
    p.add('<path fill="#a4562a" d="M-88 74Q-134 6 -114 -48Q-102 -74 -84 -56L-66 -14Q-88 -122 -56 -136Q-34 -140 -32 -96L-26 -26Q-8 -150 24 -146Q46 -140 36 -96L16 -22Q58 -126 90 -110Q110 -94 88 -40Q92 34 54 80Q-10 108 -88 74Z"/>');
    p.add('<path fill="#8a4420" d="M-62 40Q-40 0 4 4Q46 8 58 40Q50 72 0 78Q-48 76 -62 40Z"/>');
    p.add('<path fill="none" stroke="#ffd9a3" stroke-width="5" stroke-linecap="round" stroke-dasharray="12 11" d="M-84 60Q-10 96 60 66"/>');
    p.add('<path fill="none" stroke="#6e3418" stroke-width="8" stroke-linecap="round" d="M88 -66Q74 -44 42 -30M94 -86Q86 -60 60 -52M60 -90L88 -58"/>');
  }, -8);
  ball(g, 596, 832, 74, '#ffffff', '#4b2a18', (p) => {
    for (const s of [-1, 1]) {
      p.add(`<path fill="none" stroke="#e5484d" stroke-width="6" d="M${s * 66} -66Q${s * 6} 0 ${s * 66} 66"/>`);
      for (const [x, y] of [[50, -42], [40, -22], [36, 0], [40, 22], [50, 42]]) p.line([[s * (x - 12), y - 5], [s * (x + 11), y + 5 * Math.sign(y || 1)]], '#e5484d', 5, { t: 0 });
    }
  }, 28);
  g.at(930, 846, 1.12, (p) => {
    p.add('<path fill="#e9b26a" d="M-236 -13L-60 -20Q60 -40 190 -39Q234 -36 234 0T190 39Q60 40 -60 20L-236 13Z"/>');
    p.add('<path fill="#cf8f45" d="M-236 4Q20 10 234 6Q230 37 190 39Q60 40 -60 20L-236 13Z"/>');
    p.add('<path fill="#2a6357" d="M-236 -14L-110 -18V18L-236 14Z"/>');
    p.bar(-254, -25, 24, 50, 10, '#cf8f45');
    for (let i = 0; i < 5; i++) p.line([[-222 + i * 24, 13], [-206 + i * 24, -14]], '#ffd45a', 5, { t: 0 });
    p.add('<path fill="#b9762f" d="M52 -34Q58 0 52 36L68 37Q74 0 68 -36Z"/>');
  }, -24);
  return g.svg(FIT);
}

export function tabletennis() {
  const g = new Picture(W, H);
  const r = random(66);
  bands(g, [[0, '#ffd95c'], [130, '#ffe07a'], [260, '#ffe899'], [370, '#fff1bd']]);
  cloud(g, 130, 150, 270, '#fff8dc');
  cloud(g, 770, 100, 300, '#fff4cb');
  g.land([[0, 470], [240, 430], [520, 464], [840, 424], [1200, 460]], '#f0a35c');
  for (let i = 0; i < 9; i++) tree(g, 20 + i * 146 + r() * 40, 520, 1 + r() * 0.4, '#d9683f', '#f08a4b', '#8a4a2c');
  g.land([[0, 520], [300, 506], [640, 520], [900, 504], [1200, 516]], '#e8b451');
  // a bench and leaves
  g.at(1040, 566, 1, (p) => {
    for (const y of [-74, -54]) p.bar(-110, y, 220, 13, 4, '#a4552d');
    p.bar(-116, -28, 232, 14, 4, '#b9693a');
    for (const x of [-88, 76]) p.bar(x, -80, 11, 90, 3, '#5a3324');
  });
  g.bar(0, 600, W, 410, 0, '#d99a45');
  g.land([[0, 610], [320, 596], [700, 612], [1200, 598]], '#d99a45');
  for (let i = 0; i < 34; i++) {
    const [x, y] = [r() * W, 600 + r() * 390];
    g.at(x, y, 0.5 + (y - 560) / 460, (p) => p.add(`<path fill="${['#e2703f', '#f3b04f', '#b9572f'][i % 3]}" d="M-16 0Q0 -14 18 0Q0 12 -16 0Z"/>`), r() * 80 - 40);
  }
  // the table: far edge, near edge, legs
  const [fl, fr, nr, nl] = [[330, 520], [890, 520], [1130, 800], [90, 800]];
  const on = (u, v) => {
    // u across, v from far (0) to near (1), in perspective
    const k = v / (v + (1 - v) * (1040 / 560));
    return [fl[0] + (nl[0] - fl[0]) * k + (fr[0] - fl[0] + (nr[0] - nl[0] - fr[0] + fl[0]) * k) * u, fl[1] + (nl[1] - fl[1]) * k];
  };
  g.poly([[120, 860], [1100, 860], [1180, 960], [40, 960]], '#b87a30', ' opacity=".7"');
  g.poly([[180, 800], [220, 800], [206, 950], [176, 950]], '#23395c');
  g.poly([[1000, 800], [1040, 800], [1044, 950], [1014, 950]], '#23395c');
  g.poly([[206, 868], [1016, 868], [1016, 884], [204, 884]], '#23395c');
  g.poly([fl, fr, nr, nl], '#1f6fb5');
  g.poly([on(0.5, 0), on(1, 0), on(1, 1), on(0.5, 1)], '#2a7fc8');
  g.poly([nl, nr, [1128, 832], [92, 832]], '#174f86');
  const stripe = (p, w) => g.poly(p, w ?? '#ffffff');
  stripe([on(0, 0), on(1, 0), on(1, 0.02), on(0, 0.02)]);
  stripe([on(0, 0.965), on(1, 0.965), on(1, 1), on(0, 1)]);
  stripe([on(0, 0), on(0.016, 0), on(0.016, 1), on(0, 1)]);
  stripe([on(0.984, 0), on(1, 0), on(1, 1), on(0.984, 1)]);
  stripe([on(0.496, 0), on(0.504, 0), on(0.504, 1), on(0.496, 1)]);
  // the net
  const [na, nb] = [on(0, 0.5), on(1, 0.5)];
  const n = [[na[0] - 34, na[1] - 72], [nb[0] + 34, nb[1] - 72], [nb[0] + 34, nb[1] - 4], [na[0] - 34, na[1] - 4]];
  g.poly(n, '#0f3f6d', ' opacity=".35"');
  mesh(g, n, 46, 5, '#dcebf7', 2, 0.8);
  g.poly([[n[0][0], n[0][1] - 5], [n[1][0], n[1][1] - 5], [n[1][0], n[1][1] + 9], [n[0][0], n[0][1] + 9]], '#ffffff');
  for (const x of [n[0][0] - 9, n[1][0] - 3]) g.bar(x, n[0][1] - 10, 12, 86, 3, '#23395c');
  // two bats and the ball
  const bat = (c, d) => (p) => {
    p.add('<path fill="#8a5530" d="M-26 100H26L34 214Q34 228 20 228H-20Q-34 228 -34 214Z"/>');
    p.add('<path fill="#c98d4b" d="M-26 100H12L16 228H-20Q-34 228 -34 214Z"/>');
    p.add(`<path fill="${d}" d="M0 -146Q132 -140 134 -8Q132 84 48 118H-48Q-132 84 -134 -8Q-132 -140 0 -146Z"/>`);
    p.add(`<path fill="${c}" d="M-8 -146Q120 -138 122 -10Q120 76 42 112H-54Q-134 80 -136 -10Q-134 -140 -8 -146Z"/>`);
    p.add('<path fill="#e9c08a" d="M-118 62Q0 96 106 58Q86 92 48 116H-50Q-94 98 -118 62Z"/>');
  };
  g.oval(548, 792, 190, 24, '#154a80', ' opacity=".7"');
  g.at(520, 640, 1.02, bat('#e5484d', '#a92f38'), -38);
  g.at(852, 664, 1.08, bat('#2b2f3a', '#171a22'), 34);
  g.oval(700, 770, 46, 9, '#154a80', ' opacity=".7"');
  g.add('<path fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-dasharray="3 24" d="M700 352Q730 250 850 226T1010 330"/>');
  g.circle(684, 420, 45, '#ffffff');
  g.add('<path fill="#e6d9c0" d="M729 420A45 45 0 0 1 654 453Q710 456 718 390Q729 404 729 420Z"/>');
  return g.svg(FIT);
}
