// More worlds: running, horse riding, ice skating, skateboarding. 1200 x 1000, y goes down.
import { Picture, f1, random } from './kit.mjs';
import { H, W, bands, birds, cloud, firs, floor, mountain, tree, wavy } from './parts.mjs';

const FIT = { fit: 'xMidYMid slice' };

// one running shoe, its toe to the right, about 420 wide
const shoe = (c, dark, sole, stripe) => (p) => {
  p.add(`<path fill="${sole}" d="M-214 -2Q-222 34 -196 44H176Q222 42 218 6Q214 -8 196 -8Z"/>`);
  p.add('<path fill="#2b2440" d="M-206 30Q-204 44 -196 46H176Q206 46 214 30Z"/>');
  p.add(`<path fill="${c}" d="M-208 -4Q-226 -84 -204 -140Q-190 -164 -156 -152Q-120 -128 -84 -146Q-56 -160 -34 -140Q10 -84 74 -70Q170 -58 206 -22Q216 -8 208 4Q0 22 -208 4Z"/>`);
  p.add(`<path fill="${dark}" d="M-208 -4Q-226 -84 -204 -140Q-190 -164 -156 -152Q-150 -80 -138 8Q-176 10 -208 4Z"/>`);
  p.add(`<path fill="${dark}" d="M120 -56Q180 -44 206 -22Q216 -8 208 4Q160 12 118 13Q144 -20 120 -56Z"/>`);
  p.add(`<path fill="${stripe}" d="M-108 8Q-40 -20 -8 -92L20 -74Q-2 -14 -52 14Z"/>`);
  p.add(`<path fill="${stripe}" d="M-34 13Q24 -10 50 -58L78 -50Q62 -8 26 14Z"/>`);
  p.add('<path fill="#2b2440" d="M-188 -150Q-120 -118 -56 -150Q-46 -134 -60 -128Q-120 -104 -178 -134Z"/>');
  for (const [x, y] of [[-34, -128], [-8, -104], [20, -86], [50, -76]]) p.line([[x - 14, y + 14], [x + 14, y - 8]], '#ffffff', 9, { t: 0 });
};

export function running() {
  const g = new Picture(W, H);
  const r = random(71);
  bands(g, [[0, '#ffb68a'], [120, '#ffc79a'], [240, '#ffd9ad'], [340, '#ffe9c4']]);
  g.circle(700, 400, 170, '#fff3d6', ' opacity=".55"');
  g.circle(700, 400, 100, '#fff1c0');
  cloud(g, 120, 190, 290, '#ffe6cd');
  cloud(g, 830, 130, 260, '#ffdcc0');
  birds(g, [[460, 250, 1.1], [512, 276, 0.8], [432, 290, 0.7]], '#a4506a');
  // the skyline behind the park
  const block = (x, y, w, c, lit) => {
    g.bar(x, y, w, 470 - y, 3, c);
    for (let i = 0; i < Math.floor((w - 14) / 20); i++) for (let k = 0; k < Math.floor((450 - y) / 28); k++) if (r() < 0.55) g.bar(x + 12 + i * 20, y + 14 + k * 28, 10, 14, 1.5, lit);
  };
  for (const [x, y, w] of [[60, 330, 74], [150, 280, 60], [226, 352, 88], [330, 306, 66], [880, 300, 70], [966, 350, 92], [1070, 268, 62], [1140, 330, 80]]) block(x, y, w, '#d98a8f', '#ffe0a8');
  g.land([[0, 476], [180, 440], [420, 470], [700, 446], [980, 472], [1200, 440]], '#7d9a55');
  for (let i = 0; i < 16; i++) if (i < 7 || i > 9) tree(g, i * 82 + r() * 24, 500, 0.66 + r() * 0.3, '#5b7d45', '#83a453');
  g.land([[0, 520], [300, 496], [640, 512], [900, 498], [1200, 514]], '#93b45a');
  // the track, it bends towards us
  const L = [[646, 512], [560, 548], [520, 610], [420, 740], [180, 900], [-60, 1030]];
  const R = [[694, 512], [700, 548], [780, 610], [940, 740], [1130, 880], [1290, 1030]];
  const between = (p, k) => {
    const [a, b, c, d] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(p.length - 1, k + 2)]];
    return [0, 0.2, 0.4, 0.6, 0.8].map((t) => [0, 1].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3)));
  };
  const soft = (p) => [...p.slice(0, -1).flatMap((_, k) => between(p, k)), p[p.length - 1]];
  const [sl, sr] = [soft(L), soft(R)];
  const edge = (t) => sl.map((p, i) => [p[0] + (sr[i][0] - p[0]) * t, p[1] + (sr[i][1] - p[1]) * t]);
  g.poly([...sl, ...sr.slice().reverse()], '#d1583f');
  g.poly([...edge(0.66), ...sr.slice().reverse()], '#c04c37');
  const w = sl.map((p) => 2 + ((p[1] - 512) / 518) * 16);
  for (const t of [0, 0.333, 0.666, 1]) {
    const e = edge(t);
    g.poly([...e.map((p, i) => [p[0] - w[i] / 2, p[1]]), ...e.map((p, i) => [p[0] + w[i] / 2, p[1]]).reverse()], '#fff3e2');
  }
  // grass at the sides
  g.land([[0, 690], [120, 700], [240, 760], [200, 830], [60, 930], [0, 980]], '#6f9a4c');
  for (const [x, y] of [[60, 780], [130, 800], [180, 760], [40, 860], [1080, 640], [1140, 690], [1010, 620], [1170, 760]]) {
    g.line([[x, y], [x - 8, y - 26]], '#557d3b', 6);
    g.line([[x + 8, y], [x + 14, y - 32]], '#557d3b', 6);
    g.line([[x + 16, y], [x + 30, y - 20]], '#557d3b', 6);
  }
  tree(g, 1100, 640, 1.9, '#456b3c', '#6c9549', '#6b4630');
  tree(g, 80, 700, 2.3, '#456b3c', '#6c9549', '#6b4630');
  // a sign with the distance
  g.at(892, 588, 0.86, (p) => {
    p.bar(-6, -8, 12, 74, 3, '#5a4a58');
    p.bar(-66, -84, 132, 80, 12, '#ffffff');
    p.bar(-58, -76, 116, 64, 8, '#2f6f8f');
    p.add('<text x="0" y="-31" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="38" fill="#ffffff">5 km</text>');
  });
  // the shoes
  g.add('<path fill="#8f3527" opacity=".55" d="M450 900Q590 868 1010 878Q1070 898 990 920Q720 938 500 928Q440 920 450 900Z"/>');
  g.at(812, 806, 1.02, shoe('#ffcf3f', '#efa72a', '#ffffff', '#ffffff'), -7);
  g.at(640, 868, 1.2, shoe('#27b4c4', '#17879b', '#ffffff', '#ffcf3f'));
  return g.svg(FIT);
}

export function riding() {
  const g = new Picture(W, H);
  const r = random(83);
  bands(g, [[0, '#ffc777'], [130, '#ffd48f'], [260, '#ffe2ab'], [370, '#ffefcb']]);
  g.circle(300, 330, 160, '#fff6dc', ' opacity=".6"');
  g.circle(300, 330, 94, '#fff0b8');
  cloud(g, 480, 170, 300, '#fff1d6');
  cloud(g, 60, 120, 220, '#ffe6bf');
  g.land([[0, 480], [160, 430], [340, 470], [560, 410], [800, 460], [1000, 400], [1200, 440]], '#d9b27c');
  g.land([[0, 540], [240, 490], [480, 530], [720, 490], [980, 530], [1200, 490]], '#b9a35a');
  // a farm far away
  g.at(172, 520, 0.9, (p) => {
    p.poly([[-84, 0], [-84, -76], [-52, -118], [0, -138], [52, -118], [84, -76], [84, 0]], '#b8412f');
    p.poly([[30, 0], [30, -127], [52, -118], [84, -76], [84, 0]], '#97331f');
    p.poly([[-94, -72], [-57, -122], [0, -146], [57, -122], [94, -72], [82, -70], [50, -110], [0, -130], [-50, -110], [-82, -70]], '#fff1dc');
    p.bar(-34, -62, 58, 62, 2, '#fff1dc');
    p.bar(-28, -56, 46, 56, 1, '#7c2a1a');
    p.line([[-28, -56], [18, 0]], '#fff1dc', 6, { t: 0 });
    p.line([[18, -56], [-28, 0]], '#fff1dc', 6, { t: 0 });
  });
  for (const [x, s] of [[330, 0.8], [420, 0.62], [1120, 0.95], [1040, 0.7]]) tree(g, x, 530, s, '#7d8a3e', '#a3ab4e', '#7a5236');
  g.land([[0, 600], [260, 560], [560, 588], [860, 556], [1200, 584]], '#a8b24c');
  g.land([[0, 780], [300, 760], [640, 800], [920, 764], [1200, 790]], '#8c9c3f');
  // the horse stands in the field, its head to the left
  g.at(780, 800, 1.1, (p) => {
    p.oval(20, 10, 300, 24, '#6b7a2e', ' opacity=".7"');
    // tail
    p.add('<path fill="#4a2413" d="M224 -318Q300 -330 314 -240Q322 -140 286 -70Q276 -110 262 -130Q276 -210 232 -262Z"/>');
    // far legs
    p.add('<path fill="#7d4021" d="M-108 -170L-64 -170L-76 -92L-72 -14H-108L-110 -92Z"/>');
    p.add('<path fill="#7d4021" d="M128 -190L196 -190L176 -116L186 -14H150L140 -108Z"/>');
    p.bar(-110, -22, 40, 26, 4, '#3a1c10');
    p.bar(148, -22, 40, 26, 4, '#3a1c10');
    // body, neck and head
    p.add('<path fill="#a95a2c" d="M-150 -330Q-60 -300 40 -306Q140 -330 206 -312Q256 -290 246 -220Q240 -168 190 -150Q90 -128 -20 -136Q-110 -140 -146 -188Q-176 -240 -196 -330Q-214 -404 -240 -452L-184 -508Q-138 -470 -122 -404Z"/>');
    p.add('<path fill="#8f4722" d="M-146 -188Q-110 -140 -20 -136Q90 -128 190 -150Q240 -168 246 -220Q180 -178 60 -174Q-70 -172 -158 -224Z"/>');
    p.add('<path fill="#a95a2c" d="M-178 -524Q-160 -476 -200 -446Q-236 -424 -262 -386Q-296 -340 -330 -348Q-356 -358 -344 -396Q-316 -450 -282 -494Q-250 -530 -216 -536Z"/>');
    p.add('<path fill="#5f2f18" d="M-344 -396Q-356 -358 -330 -348Q-304 -342 -280 -368Q-306 -372 -316 -400Q-322 -424 -324 -430Q-336 -412 -344 -396Z"/>');
    p.add('<path fill="#ffe9cf" d="M-262 -512Q-240 -500 -262 -466Q-288 -430 -318 -404Q-324 -414 -322 -428Q-300 -466 -262 -512Z"/>');
    p.poly([[-226, -528], [-222, -584], [-192, -536]], '#8f4722');
    p.poly([[-204, -526], [-186, -580], [-168, -522]], '#a95a2c');
    p.circle(-250, -468, 9, '#2a130a');
    p.circle(-253, -471, 3, '#ffffff');
    p.oval(-332, -376, 6, 4, '#2a130a');
    // mane
    p.add('<path fill="#4a2413" d="M-214 -548Q-160 -560 -140 -500Q-104 -430 -98 -330Q-110 -318 -128 -322Q-136 -350 -140 -364Q-148 -350 -160 -352Q-158 -400 -168 -426Q-176 -416 -186 -420Q-178 -462 -186 -492Q-200 -510 -236 -508Q-240 -530 -214 -548Z"/>');
    // bridle
    p.line([[-252, -380], [-296, -436]], '#c0392b', 10, { t: 0 });
    p.line([[-272, -398], [-190, -512]], '#c0392b', 9, { t: 0 });
    p.circle(-272, -404, 9, '#ffd166');
    p.add('<path fill="none" stroke="#c0392b" stroke-width="7" stroke-linecap="round" d="M-268 -396Q-186 -330 -40 -336"/>');
    // near legs
    p.add('<path fill="#a95a2c" d="M-150 -210L-86 -190L-104 -100L-98 -14H-140L-142 -100Z"/>');
    p.add('<path fill="#a95a2c" d="M176 -210L246 -230Q254 -170 222 -120L236 -14H196L184 -112Q160 -160 176 -210Z"/>');
    p.add('<path fill="#ffe9cf" d="M-141 -64L-100 -64L-98 -14H-140ZM190 -64L229 -64L236 -14H196Z"/>');
    p.bar(-144, -20, 50, 28, 5, '#3a1c10');
    p.bar(192, -20, 50, 28, 5, '#3a1c10');
    // saddle
    p.add('<path fill="#2f6f9f" d="M-60 -314Q30 -300 100 -322L112 -208Q30 -190 -46 -204Z"/>');
    p.add('<path fill="#ffffff" d="M-47 -214Q30 -200 111 -218L112 -208Q30 -190 -46 -204Z"/>');
    p.add('<path fill="#5b2c17" d="M-44 -344Q-20 -318 20 -318T92 -352Q104 -350 98 -324Q88 -296 58 -294L50 -226Q20 -214 -2 -228L-6 -294Q-44 -300 -52 -330Q-52 -344 -44 -344Z"/>');
    p.add('<path fill="#7a4022" d="M-44 -344Q-20 -318 20 -318T92 -352Q96 -334 74 -314Q20 -290 -30 -314Q-50 -330 -44 -344Z"/>');
    p.line([[22, -232], [22, -196]], '#5b2c17', 8, { t: 0 });
    p.add('<path fill="none" stroke="#dfe6ea" stroke-width="9" d="M4 -160Q4 -196 22 -196T40 -160Z"/>');
  });
  // the fence runs in front, open on the right
  const post = (x, y, h) => {
    g.bar(x, y - h, 34, h + 40, 5, '#8a5a34');
    g.bar(x + 22, y - h, 12, h + 40, 4, '#6f4526');
    g.bar(x - 4, y - h - 8, 42, 14, 5, '#a9713c');
  };
  for (const y of [812, 880]) g.poly([[-10, y - 4], [410, y + 10], [410, y + 34], [-10, y + 20]], '#a9713c');
  for (const y of [812, 880]) g.poly([[-10, y + 12], [410, y + 26], [410, y + 34], [-10, y + 20]], '#8a5a34');
  post(66, 930, 170);
  post(362, 940, 170);
  g.land([[0, 940], [260, 926], [560, 946], [860, 924], [1200, 940]], '#76873a');
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = 930 + r() * 60;
    g.line([[x, y], [x - 8, y - 24]], '#5d6d2c', 6);
    g.line([[x + 8, y], [x + 16, y - 28]], '#5d6d2c', 6);
  }
  for (const [x, y, c] of [[470, 960, '#ff6b57'], [540, 976, '#ffd166'], [1040, 954, '#ff6b57'], [1100, 976, '#ffffff'], [180, 972, '#ffffff'], [900, 968, '#ffd166']]) {
    g.line([[x, y + 10], [x, y - 20]], '#5d6d2c', 5);
    for (const [a, b] of [[-9, 0], [9, 0], [0, -9], [0, 9]]) g.circle(x + a, y - 26 + b, 8, c);
    g.circle(x, y - 26, 6, '#c77a1c');
  }
  return g.svg(FIT);
}

export function iceskating() {
  const g = new Picture(W, H);
  const r = random(96);
  bands(g, [[0, '#1c2a63'], [110, '#27397c'], [230, '#364c96'], [340, '#4c64b0']]);
  for (let i = 0; i < 46; i++) g.circle(r() * W, r() * 330, 1.6 + r() * 2.4, '#dfe8ff', ` opacity="${f1(0.5 + r() * 0.5)}"`);
  g.circle(236, 168, 68, '#fff4cf');
  g.circle(264, 152, 58, '#27397c');
  g.poly([[0, 470], [140, 360], [250, 410], [380, 310], [520, 420], [680, 350], [820, 440], [980, 330], [1200, 460]], '#5f78c2');
  for (const [x, y, w] of [[380, 310, 60], [140, 360, 50], [680, 350, 50], [980, 330, 64]]) g.poly([[x, y], [x + w, y + w * 0.72], [x + w * 0.3, y + w * 0.62], [x, y + w * 0.9], [x - w * 0.36, y + w * 0.6], [x - w * 0.8, y + w * 0.66]], '#e6eeff');
  g.land([[0, 500], [240, 470], [520, 494], [820, 466], [1200, 488]], '#c9d8ff');
  firs(g, Array.from({ length: 22 }, (_, i) => [i * 58 + r() * 22, 514, 90 + r() * 80]), '#24407a', '#dbe7ff', r, 'left');
  // cabins with warm windows
  const cabin = (x, y, s, c) => g.at(x, y, s, (p) => {
    p.bar(-80, -78, 160, 80, 2, c);
    p.poly([[-104, -70], [0, -156], [104, -70]], '#ffffff');
    p.poly([[-80, -66], [0, -130], [80, -66]], c);
    p.bar(40, -160, 24, 50, 2, '#6b3b3b');
    p.bar(-54, -56, 38, 34, 3, '#ffd77a');
    p.bar(16, -56, 38, 34, 3, '#ffd77a');
    p.bar(-37, -56, 4, 34, 0, c);
    p.bar(33, -56, 4, 34, 0, c);
    p.circle(0, -96, 11, '#ffd77a');
  });
  cabin(330, 522, 0.96, '#a54a4a');
  cabin(890, 520, 1.06, '#8b3f52');
  g.land([[0, 540], [240, 526], [560, 536], [880, 524], [1200, 536]], '#eef4ff');
  // the rink
  g.add('<path fill="#b8d6ff" d="M-60 1010V640Q60 566 600 560T1260 640V1010Z"/>');
  g.add('<path fill="#d4e7ff" d="M-60 1010V700Q200 604 640 606T1260 720V1010Z"/>');
  g.add('<path fill="#e6f2ff" d="M60 1010Q140 760 640 740T1200 1010Z"/>');
  // reflections of the windows and tracks of the blades
  for (const [x, w] of [[300, 40], [352, 34], [860, 42], [918, 36]]) for (let i = 0; i < 5; i++) g.bar(x + (r() - 0.5) * 12, 584 + i * 17, w - i * 5, 7, 3.5, '#ffe2a0', ' opacity=".8"');
  for (const d of ['M40 760Q300 640 640 700T1180 700', 'M-20 900Q260 700 560 780T1010 660', 'M200 1010Q420 800 760 850T1220 800', 'M330 660Q440 760 640 720Q820 680 780 640Q700 600 560 640Q420 700 520 800']) g.add(`<path fill="none" stroke="#8fb6ec" stroke-width="5" stroke-linecap="round" d="${d}"/>`);
  // snow at the edge and a string of lights
  g.land([[0, 900], [90, 880], [190, 920], [270, 1010], [1200, 1010]], '#ffffff');
  g.add('<path fill="#ffffff" d="M930 1010Q980 930 1080 920T1210 860V1010Z"/>');
  g.bar(60, 330, 13, 560, 4, '#6b3b3b');
  g.bar(1140, 300, 13, 570, 4, '#6b3b3b');
  g.add('<path fill="none" stroke="#17224f" stroke-width="5" d="M66 338Q360 480 620 386T1146 308"/>');
  const on = [[66, 338], [360, 480], [620, 386]];
  const on2 = [[620, 386], [880, 292], [1146, 308]];
  const q = (p, t) => [0, 1].map((i) => (1 - t) ** 2 * p[0][i] + 2 * t * (1 - t) * p[1][i] + t * t * p[2][i]);
  let n = 0;
  for (const c of [on, on2]) for (let t = 0.09; t < 1; t += 0.152) {
    const [x, y] = q(c, t);
    g.circle(x, y + 17, 24, ['#ffd77a', '#ff8f6b', '#8fe0d0'][n % 3], ' opacity=".28"');
    g.circle(x, y + 17, 12, ['#ffd77a', '#ff8f6b', '#8fe0d0'][n++ % 3]);
  }
  // a pair of skates
  const skate = (p) => {
    p.add('<path fill="#7f93b8" d="M-150 118H150Q184 116 188 92L200 96Q198 134 152 134H-158Q-166 126 -150 118Z"/>');
    p.add('<path fill="#aebfda" d="M-150 118H150Q184 116 188 92L194 94Q190 124 152 125H-158Z"/>');
    p.poly([[-122, 70], [-72, 70], [-82, 122], [-112, 122]], '#94a7ca');
    p.poly([[62, 70], [124, 70], [112, 122], [74, 122]], '#94a7ca');
    p.add('<path fill="#4b2f3f" d="M-146 44H176Q190 58 178 78H-66V94H-148Z"/>');
    p.add('<path fill="#ffffff" d="M-146 48Q-166 -60 -138 -196Q-60 -214 -2 -192Q-4 -110 18 -66Q60 -40 130 -30Q184 -12 180 48Z"/>');
    p.add('<path fill="#dbe4f5" d="M-146 48Q-166 -60 -138 -196Q-122 -202 -104 -204Q-122 -80 -84 48Z"/>');
    p.add('<path fill="#dbe4f5" d="M96 -36Q184 -30 180 48H104Q134 6 96 -36Z"/>');
    p.add('<path fill="#ff7b9c" d="M-150 -204Q-66 -226 6 -200Q14 -182 4 -170Q-70 -192 -146 -174Q-160 -186 -150 -204Z"/>');
    for (let i = 0; i < 5; i++) {
      const [x, y] = [[-18, -144], [-14, -112], [-2, -80], [24, -58], [60, -44]][i];
      p.line([[x - 24, y + 12], [x + 16, y - 6]], '#ff7b9c', 9, { t: 0 });
    }
  };
  g.at(876, 760, 1.02, skate, 9);
  g.add('<path fill="none" stroke="#ff7b9c" stroke-width="9" stroke-linecap="round" d="M656 608Q616 528 706 534Q746 548 716 598M716 598Q800 508 872 582"/>');
  g.at(668, 796, 1.14, skate, -4);
  for (let i = 0; i < 34; i++) g.circle(r() * W, r() * 960, 3 + r() * 5, '#ffffff', ' opacity=".9"');
  return g.svg(FIT);
}

export function skateboarding() {
  const g = new Picture(W, H);
  const r = random(104);
  bands(g, [[0, '#6e5bd6'], [120, '#8c6be0'], [240, '#b57fe2'], [340, '#de97da'], [430, '#ffb7c5']]);
  g.circle(560, 400, 210, '#ffd8b0', ' opacity=".45"');
  g.circle(560, 400, 130, '#ffe0a3');
  cloud(g, 120, 210, 280, '#d3a4ea');
  cloud(g, 820, 150, 300, '#c795e8');
  const house = (x, y, w, c) => {
    g.bar(x, y, w, 560 - y, 2, c);
    for (let i = 0; i < Math.floor((w - 16) / 26); i++) for (let k = 0; k < Math.floor((540 - y) / 34); k++) if (r() < 0.4) g.bar(x + 14 + i * 26, y + 18 + k * 34, 13, 17, 1.5, '#ffd98a');
  };
  for (const [x, y, w] of [[-10, 380, 100], [90, 320, 84], [184, 410, 110], [310, 350, 80], [760, 390, 96], [866, 310, 92], [968, 370, 120], [1096, 290, 110]]) house(x, y, w, '#7a4fb0');
  for (const [x, y, w] of [[60, 460, 120], [240, 480, 130], [700, 470, 140], [880, 450, 110], [1040, 478, 170]]) house(x, y, w, '#5a3a94');
  for (const [x, s] of [[430, 0.8], [640, 0.72], [1010, 0.9]]) tree(g, x, 580, s, '#3f3a86', '#5a54a8', '#38245f');
  // the skate park
  g.bar(0, 560, W, 450, 0, '#c9bfe6');
  g.bar(0, 560, W, 14, 0, '#e8e1fa');
  g.poly([[0, 760], [1200, 700], [1200, 1010], [0, 1010]], '#b5a9da');
  // quarter pipe on the left
  g.add('<path fill="#8f7fc6" d="M0 470H150Q170 690 420 742L0 800Z"/>');
  g.add('<path fill="#a596d6" d="M0 470H96Q120 720 330 760L0 806Z"/>');
  g.bar(-10, 458, 170, 18, 9, '#ffcf4d');
  g.bar(110, 380, 8, 84, 2, '#4a3080');
  g.bar(20, 380, 8, 84, 2, '#4a3080');
  g.bar(-10, 378, 130, 9, 4, '#4a3080');
  // funbox with a rail on the right
  g.poly([[800, 640], [900, 580], [1210, 570], [1210, 700], [850, 716]], '#8f7fc6');
  g.poly([[900, 580], [1210, 570], [1210, 590], [890, 600]], '#ded6f5');
  g.line([[850, 566], [1210, 528]], '#ffcf4d', 13, { t: 0 });
  for (const x of [930, 1080]) g.line([[x, 558 - (x - 930) * 0.1], [x + 4, 600]], '#ffcf4d', 10, { t: 0 });
  // paint on the wall
  g.add('<path fill="#5fe0d0" d="M1050 622L1062 646L1088 650L1069 668L1074 694L1050 682L1027 694L1031 668L1012 650L1038 646Z"/>');
  g.line([[430, 846], [860, 806]], '#9c8fc9', 6, { t: 0 });
  g.line([[0, 930], [360, 880]], '#9c8fc9', 6, { t: 0 });
  // the board in the air, wheels to us
  g.oval(740, 930, 240, 22, '#8d7fc0', ' opacity=".8"');
  g.at(730, 724, 1.16, (p) => {
    p.add('<path fill="#2e1d55" d="M-292 -60Q-316 -70 -302 -88Q-284 -102 -260 -84L-206 -46Q0 -30 206 -46L260 -84Q284 -102 302 -88Q316 -70 292 -58L222 -10Q0 14 -222 -10Z"/>');
    p.add('<path fill="#ff6f91" d="M-292 -52Q-300 -62 -292 -72Q-284 -80 -268 -70L-212 -30Q0 -12 212 -30L268 -70Q284 -80 292 -72Q300 -62 290 -50L222 2Q0 28 -222 2Z"/>');
    p.add('<path fill="#d94a78" d="M-222 2Q0 28 222 2L240 -11Q0 16 -240 -11Z"/>');
    for (const x of [-150, 150]) {
      p.poly([[x - 46, 8], [x + 46, 8], [x + 22, 42], [x - 22, 42]], '#c9d2e6');
      p.poly([[x + 4, 8], [x + 46, 8], [x + 22, 42], [x + 4, 42]], '#9fabc8');
      p.circle(x, 56, 37, '#ffcf4d');
      p.circle(x, 56, 37, '#e6a92e', ' clip-path="inset(50% 0 0 0)"');
      p.circle(x, 56, 15, '#ffffff');
      p.circle(x, 56, 6, '#2e1d55');
    }
  }, -13);
  // a helmet on the ground
  g.at(1030, 898, 1, (p) => {
    p.oval(0, 34, 128, 13, '#8d7fc0', ' opacity=".8"');
    p.add('<path fill="none" stroke="#2e1d55" stroke-width="9" d="M-58 20Q-20 56 40 28"/>');
    p.add('<path fill="#27c4b8" d="M-108 26Q-120 -88 0 -96Q112 -92 112 14Q112 26 100 26H-22Q-52 26 -62 10Q-76 28 -108 26Z"/>');
    p.add('<path fill="#159a94" d="M-108 26Q-120 -88 0 -96Q-66 -72 -62 10Q-76 28 -108 26Z"/>');
    for (const [x, y] of [[-6, -62], [34, -62], [70, -48]]) p.bar(x, y, 22, 40, 11, '#0f6f70');
  });
  return g.svg(FIT);
}
