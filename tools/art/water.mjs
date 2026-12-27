// More worlds: swimming, snorkelling, rowing, sailing, fishing. 1200 x 1000, y goes down.
import { Picture, brain, f1, plate, random, seafan, staghorn, star, tubes } from './kit.mjs';
import { H, W, bands, birds, cloud, firs, floor, palm, tree, wavy } from './parts.mjs';

const FIT = { fit: 'xMidYMid slice' };

// half above, half below the surface
export function snorkeling() {
  const g = new Picture(W, H);
  const r = random(15);
  bands(g, [[0, '#ffe9b0'], [90, '#fff1c9'], [170, '#fff7dd']]);
  g.circle(890, 190, 104, '#ffffff', ' opacity=".55"');
  g.circle(890, 190, 62, '#ffd977');
  cloud(g, 500, 96, 220, '#ffffff');
  // a small island on the horizon
  g.blob([[60, 300], [110, 250], [210, 226], [310, 248], [370, 300]], '#4fb58a');
  g.blob([[40, 304], [120, 282], [300, 280], [400, 304]], '#ffe2a6');
  palm(g, 180, 268, 0.42);
  palm(g, 262, 270, 0.34, true);
  birds(g, [[600, 180, 0.9], [642, 200, 0.7]], '#4a9c86');
  // the water, from light to deep
  [['#7fe6d2', 296, 7], ['#46d1bf', 372, 10], ['#25b9ad', 470, 12], ['#159c98', 590, 12], ['#0f8286', 720, 12]].forEach(([c, y, a], i) => g.land(wavy(y, a, 3 - (i % 2), i * 1.3), c));
  g.line(wavy(297, 7, 3, 0), '#ffffff', 8);
  for (const [x, w, d] of [[330, 60, 120], [560, 90, 110], [830, 60, 90], [1010, 80, 70]]) g.poly([[x, 306], [x + w, 306], [x + w * 2 + d, 860], [x + d, 860]], '#ffffff', ' opacity=".12"');
  // far rocks
  g.blob([[-40, 1000], [-20, 640], [70, 560], [170, 600], [230, 700], [330, 760], [400, 1000]], '#0f7478');
  g.blob([[900, 1000], [930, 780], [1010, 660], [1110, 600], [1240, 620], [1240, 1000]], '#0f7478');
  // sand
  g.land([[0, 850], [220, 830], [480, 850], [760, 820], [1000, 836], [1200, 812]], '#ffe7ae');
  g.land([[0, 890], [260, 868], [520, 886], [820, 860], [1200, 858]], '#f3cf8a');
  for (const [x, y, w] of [[420, 880, 90], [560, 912, 120], [700, 880, 70], [830, 920, 100], [360, 930, 80]]) g.line([[x, y], [x + w * 0.3, y - 7], [x + w * 0.65, y + 4], [x + w, y - 3]], '#dcae62', 5);
  // the turtle
  g.at(742, 580, 1.12, (p) => {
    p.add('<path fill="#4d9a5c" d="M46 -30Q92 -128 186 -158Q206 -150 190 -118Q150 -50 84 -8Z"/>');
    p.add('<path fill="#4d9a5c" d="M-96 -8Q-150 -34 -186 -30Q-190 -10 -158 6Q-126 22 -92 24Z"/>');
    p.add('<path fill="#7cc77b" d="M104 -22Q146 -44 182 -40Q214 -34 214 -10Q210 14 178 18Q138 20 106 10Z"/>');
    p.add('<path fill="#5fae66" d="M108 6Q150 16 186 8Q208 2 214 -10Q210 14 178 18Q138 20 106 12Z"/>');
    p.circle(184, -20, 6.5, '#17352d');
    p.circle(186, -22, 2.2, '#ffffff');
    p.add('<path fill="#ffe0a0" d="M-128 14Q-20 66 126 6L112 -8H-120Z"/>');
    p.add('<path fill="#2c7a55" d="M-138 14Q-134 -74 -30 -96Q78 -106 130 -22Q138 -4 124 8Q-10 44 -138 14Z"/>');
    p.add('<path fill="#1f6247" d="M-138 14Q-10 44 124 8Q138 -4 130 -22Q60 22 -132 -6Z"/>');
    for (const d of ['M-104 -26L-78 -66L-34 -78L-22 -40L-58 -14Z', 'M-24 -80L34 -82L50 -46L16 -20L-12 -40Z', 'M44 -80Q82 -70 104 -40L88 -22L58 -46Z', 'M-46 -8L-14 -30L14 -12L2 6L-34 8Z', 'M28 -12L56 -36L82 -16L62 0L22 4Z']) p.add(`<path fill="#58b37a" d="${d}"/>`);
    p.add('<path fill="#7cc77b" d="M58 12Q104 92 60 184Q36 190 24 142Q10 70 18 16Z"/>');
    p.add('<path fill="#5fae66" d="M58 12Q104 92 60 184Q50 186 42 176Q70 90 44 14Z"/>');
    p.add('<path fill="#7cc77b" d="M-92 18Q-150 44 -172 98Q-146 112 -112 82Q-84 54 -70 24Z"/>');
    for (const [x, y, s] of [[50, 60, 7], [40, 92, 6], [54, 122, 6], [-120, 62, 6], [140, -22, 5], [156, 2, 4]]) p.circle(x, y, s, '#4d9a5c');
  }, -10);
  // mask and snorkel float at the surface
  g.at(992, 280, 0.98, (p) => {
    p.add('<path fill="none" stroke="#ff7a45" stroke-width="17" stroke-linecap="round" d="M96 22V-92Q96 -124 124 -124"/>');
    p.add('<path fill="none" stroke="#ffffff" stroke-width="17" stroke-linecap="round" d="M97 -92Q97 -124 124 -124"/>');
    p.add('<path fill="none" stroke="#d95a28" stroke-width="17" stroke-linecap="round" d="M96 18Q96 74 44 82"/>');
    p.add('<path fill="#14394a" d="M-104 -28Q-104 -52 -80 -52H56Q80 -52 80 -28V8Q80 40 46 40Q24 40 12 20Q0 2 -12 2T-36 20Q-48 40 -70 40Q-104 40 -104 8Z"/>');
    p.add('<path fill="#8ff0e6" d="M-90 -28Q-90 -38 -80 -38H-22V-12Q-38 -8 -48 10Q-56 26 -70 26Q-90 26 -90 8ZM-2 -38H56Q66 -38 66 -28V8Q66 26 46 26Q32 26 24 10Q14 -8 -2 -12Z"/>');
    p.add('<path fill="#ffffff" opacity=".8" d="M-80 -30H-56L-80 -2ZM10 -30H34L12 -14Z"/>');
  }, -4);
  g.line([[850, 300], [900, 294], [960, 303], [1040, 296], [1130, 304], [1200, 297]], '#ffffff', 8);
  // reef in front
  g.land([[0, 800], [90, 780], [190, 850], [300, 920], [420, 980], [470, 1010], [1200, 1010]], '#0c5a64');
  g.at(96, 806, 1, staghorn(130, '#ff7f8a', r));
  g.at(214, 872, 1, brain(50, '#ffd166'));
  g.at(320, 944, 1, tubes(80, '#c084fc', r));
  g.land([[720, 1010], [800, 960], [900, 930], [1000, 860], [1100, 830], [1200, 760]], '#0c5a64');
  g.at(860, 948, 1, plate(66, '#ff9f5a'));
  g.at(970, 884, 1, seafan(128, '#ff6f91'));
  g.at(1084, 842, 1, staghorn(136, '#ffd166', r));
  g.at(1176, 800, 1, brain(40, '#7ee0c0'));
  g.at(1120, 948, 1, tubes(88, '#ff8a5c', r));
  g.at(620, 902, 1, star(27, '#ff7a45'), 12);
  // small fish
  const fish = (x, y, s, c, flip) => g.at(x, y, s, (p) => {
    p.add(`<path fill="${c}" d="M-30 0Q-8 -24 26 -10Q36 -4 38 0Q36 4 26 10Q-8 24 -30 0Z"/>`);
    p.poly([[-24, 0], [-50, -16], [-44, 0], [-50, 16]], c);
    p.add('<path fill="#ffffff" opacity=".75" d="M2 -15Q10 0 2 15L-6 15Q2 0 -6 -15Z"/>');
    p.circle(22, -3, 3, '#17352d');
  }, 0, flip);
  for (const [x, y, s, f] of [[330, 470, 1, 0], [400, 510, 0.8, 0], [300, 540, 0.75, 0], [880, 640, 0.9, 1], [950, 690, 0.75, 1], [860, 720, 0.65, 1]]) fish(x, y, s, f ? '#ff8c42' : '#ffd23f', !!f);
  return g.svg(FIT);
}

export function swimming() {
  const g = new Picture(W, H);
  const r = random(23);
  bands(g, [[0, '#aeeaff'], [120, '#c4f1ff'], [220, '#dcf8ff']]);
  g.circle(300, 170, 120, '#ffffff', ' opacity=".5"');
  g.circle(300, 170, 72, '#fff3c4');
  cloud(g, 560, 110, 270, '#ffffff');
  cloud(g, 960, 170, 180, '#f3fdff');
  g.land([[0, 330], [200, 290], [420, 322], [680, 286], [940, 320], [1200, 290]], '#8fd9b4');
  for (let i = 0; i < 15; i++) tree(g, i * 88 + r() * 26, 372, 0.72 + r() * 0.3, '#2f9a78', '#54ba93');
  palm(g, 1050, 392, 0.78, true);
  palm(g, 132, 392, 0.7);
  // the wall and the deck on the far side
  g.bar(0, 368, W, 18, 0, '#ffffff');
  g.bar(0, 384, W, 90, 0, '#ffe6bd');
  g.bar(0, 384, W, 9, 0, '#e9c78f');
  const parasol = (x, y, s, a, b) => g.at(x, y, s, (p) => {
    p.bar(-4, -120, 8, 124, 3, '#ffffff');
    p.add(`<path fill="${a}" d="M-84 -112Q-70 -176 0 -180Q70 -176 84 -112Z"/>`);
    p.add(`<path fill="${b}" d="M-34 -112Q-26 -172 0 -180Q26 -172 34 -112Z"/>`);
    p.bar(-56, -26, 92, 10, 4, '#ffffff');
    p.poly([[36, -24], [70, -58], [78, -50], [46, -16]], '#ffffff');
    p.bar(-48, -18, 7, 20, 2, '#b9cfd6');
    p.bar(22, -18, 7, 20, 2, '#b9cfd6');
  });
  parasol(330, 446, 0.86, '#ff6f61', '#ffffff');
  parasol(560, 446, 0.86, '#ffc53d', '#ffffff');
  parasol(800, 446, 0.86, '#ff6f61', '#ffffff');
  // the pool: lanes that run away from us
  const at = floor({ cx: 640, hy: 250, f: 900, h: 2.6 });
  const far = 10.6;
  const near = 3.1;
  g.poly([at(-13, far), at(13, far), at(13, 2.4), at(-13, 2.4)], '#2cc4e4');
  g.poly([at(-13, far), at(13, far), at(13, far - 0.35), at(-13, far - 0.35)], '#0f7fa8');
  for (let i = 0; i < 7; i++) {
    const z = 9.6 - i * 1.02;
    g.poly([at(-13, z), at(13, z), at(13, z - 0.5), at(-13, z - 0.5)], i % 2 ? '#20b4d8' : '#27bcde');
  }
  // the dark line on the floor of every lane
  for (let k = -5; k <= 5; k++) {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(at(k * 2.2 + 1.1 + Math.sin(i * 2.1 + k) * 0.035, 9.9 - i * 0.7));
    g.line(pts, '#0f86b3', 11, { opacity: 0.5 });
  }
  // light on the water
  for (let i = 0; i < 46; i++) {
    const z = 3 + r() * 7;
    const [x, y] = at((r() - 0.5) * 20, z);
    const w = 260 / z;
    g.line([[x, y], [x + w * 0.35, y - 26 / z], [x + w * 0.7, y + 16 / z], [x + w, y - 8 / z]], '#a5eefa', f1(20 / z), { opacity: 0.8 });
  }
  // lane ropes: floats that get bigger towards us
  for (let k = -5; k <= 5; k++) {
    let z = far - 0.4;
    let n = 0;
    while (z > 2.5) {
      const [x, y] = at(k * 2.2, z);
      const s = 92 / z;
      g.oval(x, y, s * 0.62, s * 0.4, Math.floor(n / 2) % 2 ? '#ffffff' : '#ff5a4f');
      z -= 0.24;
      n++;
    }
  }
  // a swim ring
  g.at(672, 716, 1.05, (p) => {
    p.oval(0, 24, 142, 40, '#0f86b3', ' opacity=".45"');
    p.oval(0, 0, 138, 56, '#ff7b9c');
    p.add('<path fill="#d94a72" d="M-138 0A138 56 0 0 0 138 0Q138 30 98 46A138 56 0 0 1 -98 46Q-138 30 -138 0Z"/>');
    for (const d of ['M-104 -38L-62 -18L-46 -24L-72 -48Z', 'M104 -38L62 -18L46 -24L72 -48Z', 'M-66 50L-40 20L-20 23L-30 57Z', 'M66 50L40 20L20 23L30 57Z']) p.add(`<path fill="#ffffff" d="${d}"/>`);
    p.oval(0, -2, 66, 24, '#1a9cc2');
    p.add('<path fill="#0f86b3" d="M-66 -2A66 24 0 0 1 66 -2Q40 -16 0 -16T-66 -2Z"/>');
  }, -6);
  // our side of the pool with a starting block
  g.poly([[0, 930], [1200, 930], [1200, 1000], [0, 1000]], '#ffe6bd');
  g.bar(0, 912, W, 26, 0, '#ffffff');
  for (let i = 0; i < 16; i++) g.bar(i * 78 + 4, 917, 66, 14, 2, '#2a9fd0');
  g.at(972, 962, 1.1, (p) => {
    p.oval(6, 8, 176, 20, '#d5ab6b', ' opacity=".7"');
    p.poly([[-96, 4], [-74, -190], [88, -190], [110, 4]], '#ffffff');
    p.poly([[40, 4], [34, -190], [88, -190], [110, 4]], '#cfe6ee');
    p.poly([[-104, -196], [-76, -254], [96, -254], [124, -196]], '#2a9fd0');
    p.poly([[-104, -196], [124, -196], [124, -178], [-104, -178]], '#1578a6');
    for (let i = 0; i < 5; i++) p.line([[-84 + i * 5, -206 - i * 10], [106 - i * 5, -206 - i * 10]], '#7fd0ee', 3, { t: 0 });
    p.add('<path fill="none" stroke="#1578a6" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" d="M-46 -108Q-42 -140 -14 -140Q14 -138 12 -112Q10 -92 -44 -46H18"/>');
  });
  // goggles on the edge
  g.at(676, 948, 1.05, (p) => {
    p.add('<path fill="none" stroke="#22424f" stroke-width="9" stroke-linecap="round" d="M-104 -4Q-150 -40 -176 -4Q-190 24 -150 28M104 -4Q146 -34 170 4"/>');
    p.add('<path fill="#ffb01f" d="M-108 -8Q-104 -40 -60 -38Q-18 -36 -14 -8Q-16 22 -58 24Q-102 24 -108 -8ZM108 -8Q104 -40 60 -38Q18 -36 14 -8Q16 22 58 24Q102 24 108 -8Z"/>');
    p.add('<path fill="#1f6f9c" d="M-96 -8Q-92 -28 -60 -27Q-28 -26 -26 -8Q-28 12 -58 13Q-92 13 -96 -8ZM96 -8Q92 -28 60 -27Q28 -26 26 -8Q28 12 58 13Q92 13 96 -8Z"/>');
    p.add('<path fill="#9be4f5" d="M-86 -10Q-80 -22 -58 -21L-72 4Q-84 2 -86 -10ZM36 -10Q42 -22 64 -21L50 4Q38 2 36 -10Z"/>');
    p.line([[-14, -8], [0, -14], [14, -8]], '#22424f', 9);
  });
  return g.svg(FIT);
}

export function rowing() {
  const g = new Picture(W, H);
  const r = random(37);
  bands(g, [[0, '#f7c9d4'], [120, '#fbd6d3'], [240, '#fde4d4'], [340, '#fef0dc']]);
  g.circle(420, 340, 150, '#fff8ea', ' opacity=".6"');
  g.circle(420, 340, 86, '#ffd9a0');
  cloud(g, 660, 130, 300, '#fff0ee');
  cloud(g, 130, 190, 200, '#fbe0e0');
  g.poly([[0, 470], [130, 380], [230, 420], [360, 350], [470, 430], [600, 390], [760, 470]], '#cfb2c9');
  g.poly([[430, 480], [620, 380], [760, 310], [860, 360], [960, 330], [1090, 410], [1200, 380], [1200, 480]], '#b79dc0');
  g.poly([[760, 310], [860, 360], [960, 330], [1090, 410], [1200, 380], [1200, 480], [820, 480], [780, 400]], '#a68cb4');
  g.land([[0, 470], [220, 442], [480, 470], [760, 440], [1000, 462], [1200, 436]], '#7b86a6');
  firs(g, Array.from({ length: 30 }, (_, i) => [i * 42 + r() * 16, 492, 62 + r() * 50]), '#54648a', '#8793b4', r, 'left');
  // mist over the lake
  g.bar(-40, 474, 620, 16, 8, '#fdeee4', ' opacity=".9"');
  g.bar(330, 462, 420, 11, 5.5, '#fdeee4', ' opacity=".7"');
  g.bar(800, 478, 460, 14, 7, '#fdeee4', ' opacity=".85"');
  // the lake
  g.bar(0, 492, W, 60, 0, '#e9c5cc');
  g.bar(0, 540, W, 90, 0, '#a7b9cf');
  g.bar(0, 620, W, 130, 0, '#6f9bb8');
  g.bar(0, 740, W, 270, 0, '#3f7898');
  for (let i = 0; i < 9; i++) g.bar(420 - (190 - i * 17) / 2 + (r() - 0.5) * 30, 500 + i * 15, 190 - i * 17, 7, 3.5, '#ffe3b8', ' opacity=".9"');
  for (let i = 0; i < 26; i++) {
    const y = 560 + r() * 400;
    g.bar(r() * W, y, 40 + (y - 500) * 0.3 * r() + 20, 5, 2.5, y > 740 ? '#6ea5c0' : '#c3d5e2', ' opacity=".7"');
  }
  // the boathouse with its ramp
  g.at(1000, 520, 1, (p) => {
    p.poly([[-150, 0], [-150, -96], [0, -176], [150, -96], [150, 0]], '#a8433f');
    p.poly([[40, 0], [40, -154], [150, -96], [150, 0]], '#8b3230');
    p.poly([[-170, -88], [0, -180], [170, -88], [160, -70], [0, -156], [-160, -70]], '#f7e6d8');
    p.bar(-96, -84, 118, 84, 3, '#4b2230');
    for (const y of [-68, -46, -24]) p.bar(-90, y, 104, 9, 4.5, y === -46 ? '#ffd166' : '#ffffff');
    p.bar(58, -74, 58, 40, 3, '#ffe3a8');
    p.bar(85, -74, 5, 40, 0, '#8b3230');
    p.poly([[-104, 0], [30, 0], [-10, 64], [-190, 64]], '#c99a78');
    p.poly([[-104, 0], [30, 0], [26, 7], [-108, 7]], '#a87a5a');
  });
  // buoys of the course
  for (const [x, y, s] of [[90, 590, 0.6], [250, 602, 0.7], [440, 616, 0.8], [650, 632, 0.9]]) {
    g.oval(x, y + 9 * s, 20 * s, 5 * s, '#5f87a5');
    g.circle(x, y, 14 * s, '#ff7a45');
    g.add(`<path fill="#d95a28" d="M${f1(x)} ${f1(y - 14 * s)}A${f1(14 * s)} ${f1(14 * s)} 0 0 1 ${f1(x)} ${f1(y + 14 * s)}Q${f1(x + 9 * s)} ${f1(y)} ${f1(x)} ${f1(y - 14 * s)}Z"/>`);
  }
  // the rowing boat: long and slim, the oars rest on the water
  g.at(700, 770, 1, (p) => {
    const oar = (x, s, far) => {
      const [ex, ey] = far ? [x + 128 * s, -104 * s] : [x - 150 * s, 122 * s];
      p.line([[x + (far ? -14 : 14), far ? 6 : -10], [ex, ey]], far ? '#e9dccb' : '#fff3df', 9 * s, { t: 0 });
      const a = Math.atan2(ey, ex - x);
      p.at(ex, ey, s, (q) => {
        q.add('<path fill="#e5484d" d="M-8 -7H20Q34 -26 92 -22Q104 -18 104 0T92 22Q34 26 20 7H-8Z"/>');
        q.add('<path fill="#ffffff" d="M58 -23Q74 -23 82 -22V22Q74 23 58 23Z"/>');
      }, (a * 180) / Math.PI);
      if (!far) {
        p.oval(ex + Math.cos(a) * 60 * s, ey + Math.sin(a) * 60 * s + 10, 74 * s, 10 * s, 'none', ' stroke="#a9d0e2" stroke-width="4"');
      }
    };
    p.add('<path fill="#2c5f7d" d="M-560 26Q0 70 520 12L400 40Q0 86 -470 48Z" opacity=".7"/>');
    for (const x of [-250, 20, 280]) oar(x, 0.82, true);
    p.add('<path fill="#ffffff" d="M-590 -8Q-330 -22 0 -24T560 -30Q470 22 260 34Q-60 46 -400 26Q-540 14 -590 -8Z"/>');
    p.add('<path fill="#d3dfe8" d="M-590 -8Q-300 12 0 12T560 -30Q470 22 260 34Q-60 46 -400 26Q-540 14 -590 -8Z"/>');
    p.add('<path fill="#e5484d" d="M-576 -2Q-300 18 0 18T548 -22L536 -14Q300 26 0 27T-552 6Z"/>');
    p.add('<path fill="#5a3a35" d="M-380 -16Q-20 -24 380 -24Q340 -4 0 -2T-380 -16Z"/>');
    for (const x of [-250, 20, 280]) {
      p.poly([[x - 26, -15], [x + 24, -16], [x + 18, -5], [x - 30, -4]], '#ffd166');
      p.line([[x - 4, 6], [x + 14, -12], [x + 26, 6]], '#90a6b5', 5, { t: 0 });
    }
    p.circle(-592, -9, 9, '#ff7a45');
    for (const x of [-250, 20, 280]) oar(x, 1, false);
  }, -5);
  // reeds in front
  for (const [x, y, h] of [[28, 1010, 330], [64, 1010, 420], [104, 1010, 300], [142, 1010, 380], [186, 1010, 260], [228, 1010, 300], [1090, 1010, 250], [1128, 1010, 330], [1170, 1010, 280]]) {
    const l = (r() - 0.5) * 40;
    g.line([[x, y], [x + l * 0.4, y - h * 0.55], [x + l, y - h]], '#2c4f5f', 8);
    g.line([[x + l * 0.9, y - h * 0.86], [x + l, y - h]], '#8a5542', 21);
    g.add(`<path fill="#3f6b74" d="M${x} ${y}Q${f1(x + 44)} ${f1(y - h * 0.4)} ${f1(x + 86)} ${f1(y - h * 0.62)}Q${f1(x + 34)} ${f1(y - h * 0.3)} ${x + 12} ${y}Z"/>`);
  }
  return g.svg(FIT);
}

export function sailing() {
  const g = new Picture(W, H);
  const r = random(44);
  bands(g, [[0, '#7db4ff'], [130, '#99c6ff'], [260, '#b9daff'], [370, '#dcedff']]);
  cloud(g, 90, 170, 330, '#ffffff');
  cloud(g, 860, 120, 270, '#ffffff');
  cloud(g, 420, 90, 170, '#eaf4ff');
  birds(g, [[330, 300, 1.2], [386, 330, 0.9], [290, 346, 0.7], [1010, 300, 0.9]], '#3e6bb0');
  // the coast with a lighthouse
  g.poly([[0, 500], [0, 430], [70, 400], [150, 416], [230, 384], [310, 430], [390, 456], [460, 500]], '#5f8fd0');
  g.poly([[150, 416], [230, 384], [310, 430], [390, 456], [460, 500], [250, 500], [220, 440]], '#4a78ba');
  g.at(216, 400, 1, (p) => {
    p.poly([[-20, 0], [-13, -118], [13, -118], [20, 0]], '#ffffff');
    p.poly([[4, 0], [3, -118], [13, -118], [20, 0]], '#d3e2f5');
    p.poly([[-18, -30], [-16, -62], [16, -62], [18, -30]], '#e5484d');
    p.poly([[-14.5, -88], [-13, -112], [13, -112], [14.5, -88]], '#e5484d');
    p.bar(-18, -124, 36, 8, 2, '#27426e');
    p.bar(-9, -144, 18, 21, 2, '#ffe08a');
    p.poly([[-14, -143], [0, -160], [14, -143]], '#27426e');
  });
  // the sea
  g.bar(0, 496, W, 70, 0, '#4f86dc');
  g.land([[0, 556], [200, 548], [420, 560], [700, 548], [960, 560], [1200, 550]], '#2f68c8');
  for (let i = 0; i < 22; i++) g.bar(r() * W, 506 + r() * 80, 36 + r() * 60, 5, 2.5, '#a9ccff', ' opacity=".75"');
  // two boats far out
  const small = (x, y, s, c) => g.at(x, y, s, (p) => {
    p.poly([[0, -6], [0, -112], [-50, -14]], '#ffffff');
    p.poly([[7, -8], [7, -96], [44, -14]], c);
    p.poly([[-56, 0], [60, 0], [40, 18], [-38, 18]], '#1c3f80');
  }, 4);
  small(1030, 530, 0.9, '#ffc53d');
  small(500, 524, 0.62, '#ff8c6b');
  g.land([[0, 640], [150, 616], [330, 650], [520, 624], [720, 660], [930, 626], [1200, 650]], '#2255b0');
  // the big one leans into the wind
  g.at(720, 760, 1.18, (p) => {
    p.line([[8, -10], [8, -566]], '#e9f1fb', 13, { t: 0 });
    p.add('<path fill="#ffffff" d="M-4 -556Q-150 -300 -206 -56Q-110 -34 -4 -42Z"/>');
    p.add('<path fill="#d6e4f7" d="M-4 -556Q-70 -290 -78 -40Q-40 -38 -4 -42Z"/>');
    for (const [y, x] of [[-430, 78], [-310, 132], [-190, 172]]) p.line([[-4, y], [-x, y + 14]], '#b9cde8', 3.4, { t: 0 });
    p.add('<path fill="#2a72cf" d="M-4 -300L-134 -286L-160 -214Q-80 -206 -4 -214Z"/>');
    p.add('<path fill="#1d57a5" d="M-4 -300L-62 -294L-74 -210Q-40 -210 -4 -214Z"/>');
    p.add('<path fill="#e5484d" d="M24 -520Q158 -300 214 -54Q110 -26 26 -52Z"/>');
    p.add('<path fill="#b8323a" d="M24 -520Q70 -300 84 -38Q54 -42 26 -52Z"/>');
    p.add('<path fill="#ffc53d" d="M12 -588L74 -574L12 -556Z"/>');
    p.line([[-204, -44], [6, -34]], '#c98d4b', 11, { t: 0 });
    p.add('<path fill="#ffffff" d="M-268 -26H262Q222 42 168 66H-170Q-244 48 -268 -26Z"/>');
    p.add('<path fill="#d3dff0" d="M-262 -8Q0 18 252 -8Q220 44 168 66H-170Q-244 48 -262 -8Z"/>');
    p.add('<path fill="#e5484d" d="M-250 18Q0 42 232 16Q206 52 168 66H-170Q-228 52 -250 18Z"/>');
    p.add('<path fill="#f3f7fd" d="M-96 -28L-74 -58H70L104 -28Z"/>');
    for (const x of [-52, -10, 32]) p.bar(x, -50, 26, 13, 6, '#27426e');
    p.add('<path fill="none" stroke="#e9f1fb" stroke-width="5" d="M-250 -28V-58H-190V-30M200 -26V-52H246"/>');
  }, 9);
  // the bow wave and the water in front
  g.blob([[420, 850], [480, 806], [560, 826], [650, 812], [760, 838], [880, 806], [980, 820], [1060, 850], [980, 880], [500, 880]], '#ffffff', 1);
  g.land([[0, 780], [170, 806], [360, 844], [560, 852], [760, 860], [980, 850], [1200, 800]], '#1a489c');
  g.land([[0, 880], [220, 906], [460, 890], [720, 920], [960, 896], [1200, 910]], '#143a82');
  for (const [x, y, w] of [[90, 850, 130], [330, 900, 160], [620, 890, 120], [900, 884, 150], [180, 950, 190], [560, 964, 170], [860, 954, 210], [1060, 860, 90]]) g.line([[x, y], [x + w * 0.3, y - 9], [x + w * 0.62, y + 5], [x + w, y - 4]], '#5c8fe0', 7);
  // a buoy
  g.at(1108, 720, 0.86, (p) => {
    p.poly([[-44, 24], [-26, -66], [26, -66], [44, 24]], '#ffc53d');
    p.poly([[10, 24], [8, -66], [26, -66], [44, 24]], '#e0a02c');
    p.poly([[-37, -12], [-31, -40], [31, -40], [37, -12]], '#22334f');
    p.line([[0, -66], [0, -106]], '#22334f', 7, { t: 0 });
    p.circle(0, -112, 11, '#e5484d');
    p.oval(0, 25, 62, 11, '#1a489c');
    p.line([[-66, 22], [-30, 16], [0, 23], [34, 15], [68, 22]], '#a9ccff', 6);
  }, -9);
  return g.svg(FIT);
}

export function fishing() {
  const g = new Picture(W, H);
  const r = random(58);
  bands(g, [[0, '#f2d06b'], [120, '#f6da80'], [240, '#fae49a'], [350, '#fdeeb8']]);
  g.circle(560, 390, 190, '#fff9df', ' opacity=".5"');
  g.circle(560, 390, 112, '#fff4c4');
  cloud(g, 100, 180, 280, '#fdf0c0');
  cloud(g, 800, 130, 300, '#fbe7a4');
  birds(g, [[790, 280, 1.1], [842, 306, 0.85], [760, 316, 0.7]], '#7d7a2f');
  g.land([[0, 460], [160, 380], [330, 420], [520, 470], [760, 430], [960, 350], [1200, 400]], '#c9bd5e');
  g.land([[0, 500], [200, 450], [420, 490], [640, 500], [860, 470], [1060, 430], [1200, 440]], '#99983e');
  firs(g, [...Array.from({ length: 10 }, (_, i) => [i * 38 + r() * 14, 508, 70 + r() * 66]), ...Array.from({ length: 11 }, (_, i) => [800 + i * 40 + r() * 14, 508, 80 + r() * 80])], '#5d6b2a', '#8b9640', r, 'right');
  // the lake with the light of the evening
  g.bar(0, 504, W, 60, 0, '#e9cf74');
  g.bar(0, 556, W, 100, 0, '#b9b45a');
  g.bar(0, 646, W, 130, 0, '#7f9450');
  g.bar(0, 766, W, 240, 0, '#4f7247');
  for (let i = 0; i < 12; i++) g.bar(560 - (230 - i * 16) / 2 + (r() - 0.5) * 36, 512 + i * 18, 230 - i * 16, 8, 4, '#fff1b8', ' opacity=".9"');
  for (let i = 0; i < 26; i++) {
    const y = 570 + r() * 400;
    g.bar(r() * W, y, 40 + r() * 80, 5, 2.5, y > 766 ? '#7fa062' : '#dcd382', ' opacity=".65"');
  }
  // rings, and a fish that jumps
  for (const [a, b] of [[128, 25], [84, 16]]) g.oval(596, 780, a, b, 'none', ' stroke="#d9e09a" stroke-width="6"');
  g.at(616, 640, 1.3, (p) => {
    p.add('<path fill="#d9772b" d="M84 34Q132 40 140 84Q108 82 82 60Z"/>');
    p.add('<path fill="#d9772b" d="M88 46Q96 84 76 106Q62 78 72 52Z"/>');
    p.add('<path fill="#f2994a" d="M-104 30Q-92 -40 -14 -44Q62 -40 98 48Q70 44 44 32Q-10 6 -50 34Q-78 50 -104 30Z"/>');
    p.add('<path fill="#ffe0a8" d="M-104 30Q-90 14 -50 4Q10 -10 60 24Q80 34 98 48Q70 44 44 32Q-10 6 -50 34Q-78 50 -104 30Z"/>');
    p.add('<path fill="#d9772b" d="M-34 -42Q-10 -84 40 -66Q36 -40 30 -34Z"/>');
    p.add('<path fill="#d9772b" d="M-28 14Q-26 46 2 52Q8 28 -4 8Z"/>');
    p.circle(-76, 8, 7.5, '#3b2a12');
    p.circle(-78, 6, 2.6, '#ffffff');
    p.line([[-54, -14], [-44, 6], [-52, 24]], '#d9772b', 5);
  });
  for (const [x, y, s] of [[500, 716, 8], [532, 692, 6], [696, 744, 8], [736, 716, 6], [476, 752, 6], [566, 742, 7]]) g.circle(x, y, s, '#f4f0c0');
  // the pier
  const plank = (y, x0, h, c) => g.poly([[x0, y], [1210, y - 12], [1210, y + h - 12], [x0 - 14, y + h]], c);
  for (const [x, y, h] of [[800, 850, 160], [960, 850, 170], [1130, 846, 180]]) {
    g.bar(x, y, 34, h, 4, '#5a3c22');
    g.bar(x + 20, y, 14, h, 2, '#432b17');
  }
  for (let i = 0; i < 6; i++) plank(772 + i * 15, 740 - i * 13, 13.5, i % 2 ? '#a9713c' : '#bb8248');
  g.poly([[668, 862], [1210, 850], [1210, 874], [668, 884]], '#7d4f28');
  // rod in its holder, the line and the float
  g.line([[888, 812], [866, 716]], '#3b2a12', 13, { t: 0 });
  g.add('<path fill="none" stroke="#3b2a12" stroke-width="13" stroke-linecap="round" d="M900 790L852 640"/>');
  g.add('<path fill="none" stroke="#c4541c" stroke-width="8" stroke-linecap="round" d="M852 640Q780 400 470 330"/>');
  g.circle(886, 716, 25, '#e5484d');
  g.circle(886, 716, 12, '#ffffff');
  g.line([[886, 716], [918, 702]], '#3b2a12', 7, { t: 0 });
  g.add('<path fill="none" stroke="#ffffff" stroke-width="3" d="M470 330Q380 560 300 812"/>');
  g.oval(300, 826, 56, 10, 'none', ' stroke="#c7d593" stroke-width="5"');
  g.circle(300, 814, 17, '#ffffff');
  g.add('<path fill="#e5484d" d="M283 814A17 17 0 0 1 317 814Z"/>');
  g.line([[300, 798], [300, 782]], '#e5484d', 6, { t: 0 });
  // box, lantern and bucket
  g.at(1010, 800, 1.1, (p) => {
    p.bar(-70, -66, 140, 68, 9, '#2f7d5a');
    p.bar(20, -66, 50, 68, 9, '#22614a');
    p.bar(-76, -78, 152, 22, 8, '#3f9a70');
    p.bar(-14, -62, 28, 18, 4, '#ffd166');
    p.add('<path fill="none" stroke="#22614a" stroke-width="9" d="M-30 -78V-94H30V-78"/>');
  });
  g.at(1138, 796, 1.1, (p) => {
    p.poly([[-44, 0], [-52, -84], [52, -84], [44, 0]], '#dfe6dc');
    p.poly([[14, 0], [18, -84], [52, -84], [44, 0]], '#b7c4b4');
    p.oval(0, -84, 52, 13, '#8fa395');
    p.add('<path fill="none" stroke="#8fa395" stroke-width="5" d="M-50 -84Q0 -150 50 -84"/>');
    p.add('<path fill="#f2994a" d="M-14 -82Q-30 -118 -2 -130Q18 -112 10 -82Z"/>');
  });
  // cattails on the left
  for (const [x, h] of [[24, 380], [66, 480], [110, 350], [152, 430], [198, 300]]) {
    const l = (r() - 0.4) * 46;
    g.line([[x, 1010], [x + l * 0.4, 1010 - h * 0.55], [x + l, 1010 - h]], '#3c5a2a', 9);
    g.line([[x + l * 0.9, 1010 - h * 0.85], [x + l, 1010 - h]], '#7d4f28', 25);
    g.add(`<path fill="#587a38" d="M${x} 1010Q${f1(x + 50)} ${f1(1010 - h * 0.4)} ${f1(x + 96)} ${f1(1010 - h * 0.62)}Q${f1(x + 40)} ${f1(1010 - h * 0.3)} ${x + 14} 1010Z"/>`);
  }
  return g.svg(FIT);
}
