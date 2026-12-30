import { currentLang, live, tr } from '@/lib/i18n';
import { activityOf } from '@/lib/activities';

// The sports of the opening scene, in the order in which they appear.
//
// So that it never gets crowded, only a few are in the landscape at the same time (SHOWN), with some room between
// them (ROOM): when a new one arrives, whoever is too close leaves, and so does the oldest one.
// The order was worked out so that four in a row are spread over the whole landscape and look different.
//
// Units: the landscape is 2000 units wide, x counts from the left and y from the waterline up (see Hero.tsx).

export type Layer = 'peaks' | 'lake' | 'shore' | 'front';

export type HeroSport = {
  value: string; // name in lib/activities.ts
  stem: string; // the word in front of ING
  w: number; // its width in em (measured from the font), so ING always sits right next to it
  plain?: boolean; // a sport without ING at the end (Tennis): ING steps aside
  blurb: string;
  card: { title: string; meta: string };
  layer: Layer;
  pin: { x: number; y: number };
  art?: { x: number; y: number; s?: number }; // where the little scene from Sports.tsx stands, and how big it is
  artLayer?: Layer; // when it is not the layer of the pin
  look?: number; // what a phone puts in the middle of the screen, when it is not the pin
  card_y?: number; // moves the example card up or down (pixels from the tip of the pin)
};

// The big word of the headline. English builds it from two pieces, Div + ING. The other languages show the whole word
// (Tauchen, Buceo, 潜水), and ING steps aside as it does for Tennis. w: its width in em, added up from the letters of the font.
const WIDTHS: Record<string, number> = {
  a: 0.54, b: 0.58, c: 0.54, d: 0.58, e: 0.54, f: 0.38, g: 0.55, h: 0.56, i: 0.23, j: 0.24, k: 0.54, l: 0.23, m: 0.86, n: 0.56, o: 0.57, p: 0.57, q: 0.57, r: 0.4, s: 0.52, t: 0.37, u: 0.56, v: 0.53, w: 0.8, x: 0.54, y: 0.54, z: 0.48,
  ß: 0.64, ' ': 0.2, '-': 0.31,
};
export function headline(s: HeroSport): { letters: string[]; w: number; ing: boolean } {
  if (currentLang() === 'en') return { letters: s.stem.split(''), w: s.w, ing: !s.plain };
  const word = s.value === 'tennis' ? tr('Tennis') : activityOf(s.value).label;
  // Hindi joins its letters, so its words must stay in one piece
  const letters = currentLang() === 'hi' ? word.split(/(?<= )/) : [...word];
  const w = [...word].reduce((sum, c) => {
    if (/\p{Script=Han}/u.test(c)) return sum + 1;
    if (/\p{Script=Devanagari}/u.test(c)) return sum + (/\p{M}/u.test(c) ? 0.12 : 0.62);
    const plain = c.normalize('NFD')[0];
    return sum + (WIDTHS[plain] ?? (WIDTHS[plain.toLowerCase()] ?? 0.5) + 0.1) - 0.045;
  }, 0);
  return { letters, w, ing: false };
}

export const SHOWN = 4; // the tent on the left is always there, so there are five things to see
const ROOM = 230; // units between two sports, so they never stand next to each other

export const HERO_SPORTS: HeroSport[] = live([
  { value: 'diving', stem: 'Div', w: 1.25, layer: 'front', pin: { x: 830, y: -92 }, art: { x: 830, y: 0 }, artLayer: 'lake', blurb: 'Reefs, wrecks and walls, and the boat ride from the school to the spot.', card: { title: 'Easy Reef', meta: '12 m deep, beginner friendly' } },
  { value: 'volleyball', stem: 'Volleyball', w: 3.883, plain: true, layer: 'lake', pin: { x: 1010, y: 126 }, art: { x: 1010, y: 37 }, blurb: 'Beach and indoor courts, with the surface and the lights.', card: { title: 'Beach Court', meta: 'Sand, lights until 22:00' } },
  { value: 'swimming', stem: 'Swimm', w: 3.113, layer: 'lake', pin: { x: 1205, y: 34 }, art: { x: 1205, y: 6, s: 0.86 }, blurb: 'Pools, lakes and beaches, with waves, tide and current by the sea.', card: { title: 'Lake Beach', meta: 'Shallow entry, showers' } },
  { value: 'biking', stem: 'Bik', w: 1.248, layer: 'shore', pin: { x: 1702, y: 116 }, art: { x: 1700, y: 60, s: 1.05 }, blurb: 'Trails and bike parks, plus shops that rent you a bike for the day.', card: { title: 'Ridge Loop', meta: '14 km, flowy descent' } },
  { value: 'climbing', stem: 'Climb', w: 2.31, layer: 'peaks', pin: { x: 1584, y: 466 }, blurb: 'Crags and gyms, with the grade and the people to climb with.', card: { title: 'Granite Crag', meta: '40 routes, 5a to 7b' } },
  { value: 'sailing', stem: 'Sail', w: 1.416, layer: 'lake', pin: { x: 836, y: 118 }, art: { x: 830, y: 8 }, blurb: 'Harbours and sailing schools, with wind, gusts and current.', card: { title: 'West Harbour', meta: '16 km/h, guest berths' } },
  { value: 'tennis', stem: 'Tennis', w: 2.66, plain: true, layer: 'lake', pin: { x: 1010, y: 92 }, art: { x: 1010, y: 37 }, blurb: 'Courts near you, with surface and lights, and which ones have both.', card: { title: 'Harbour Courts', meta: 'Hard court, lights' } },
  { value: 'skateboarding', stem: 'Skateboard', w: 4.787, layer: 'shore', pin: { x: 1492, y: 94 }, art: { x: 1492, y: 38, s: 0.9 }, blurb: 'Skateparks with bowls, ramps and lights.', card: { title: 'Concrete Bowl', meta: 'Halfpipe, lights' } },
  { value: 'snorkeling', stem: 'Snorkell', w: 3.3, layer: 'front', pin: { x: 566, y: -14 }, art: { x: 560, y: -84, s: 0.84 }, blurb: 'Clear, shallow water, and what lives in it.', card: { title: 'Star Bay', meta: '3 m deep, sheltered' } },
  { value: 'camping', stem: 'Camp', w: 2.428, layer: 'shore', pin: { x: 284, y: 112 }, card_y: -14, blurb: 'Campsites and huts with reviews, so you know the ground before you pitch.', card: { title: 'Pine Camp', meta: 'Lakeside, 12 pitches' } },
  { value: 'basketball', stem: 'Basketball', w: 4.249, plain: true, layer: 'lake', pin: { x: 1010, y: 150 }, art: { x: 1010, y: 36, s: 0.94 }, blurb: 'Outdoor hoops and halls, and how good the ground is.', card: { title: 'Island Hoops', meta: 'Full court, new nets' } },
  { value: 'golf', stem: 'Golf', w: 1.649, plain: true, layer: 'shore', pin: { x: 1492, y: 114 }, art: { x: 1492, y: 40, s: 0.94 }, blurb: 'Golf courses and clubs, with reviews from people who played there.', card: { title: 'Pine Links', meta: '9 holes, public' } },
  { value: 'skiing', stem: 'Ski', w: 1.225, layer: 'peaks', pin: { x: 1262, y: 472 }, art: { x: 1262, y: 404, s: 0.8 }, blurb: 'Ski areas and rentals, with the weather for the next seven days.', card: { title: 'North Bowl', meta: '14 runs, 3 lifts' } },
  { value: 'fishing', stem: 'Fish', w: 1.643, layer: 'shore', pin: { x: 724, y: 94 }, art: { x: 690, y: 22, s: 0.9 }, blurb: 'Quiet banks, piers and guides, with the hours around high tide.', card: { title: 'Lighthouse Rock', meta: 'Best around high tide' } },
  { value: 'iceskating', stem: 'Ice skat', w: 3.132, layer: 'lake', pin: { x: 1010, y: 78 }, art: { x: 1010, y: 34 }, blurb: 'Ice rinks, outdoors in winter and indoors all year.', card: { title: 'Island Rink', meta: 'Outdoor, skates to rent' } },
  { value: 'running', stem: 'Runn', w: 2.116, layer: 'shore', pin: { x: 1700, y: 142 }, art: { x: 1700, y: 60, s: 0.92 }, blurb: 'Tracks and running clubs near you.', card: { title: 'Lakeside Track', meta: '400 m, lit in the evening' } },
  { value: 'paddling', stem: 'Paddl', w: 2.29, layer: 'lake', pin: { x: 1205, y: 42 }, art: { x: 1205, y: 4 }, blurb: 'Put-ins and quiet bays for kayaks, canoes and boards.', card: { title: 'Calm Bay', meta: 'Sheltered, kayak friendly' } },
  { value: 'baseball', stem: 'Baseball', w: 3.431, plain: true, layer: 'shore', pin: { x: 516, y: 108 }, art: { x: 516, y: 42, s: 0.84 }, blurb: 'Fields for a game or for some practice.', card: { title: 'Cove Diamond', meta: 'Grass, dugouts' } },
  { value: 'surfing', stem: 'Surf', w: 1.738, layer: 'lake', pin: { x: 830, y: 74 }, art: { x: 830, y: 6 }, blurb: 'Breaks and surf schools, with wave height, period and tide.', card: { title: 'Long Beach', meta: '1.4 m, 11 s' } },
  { value: 'riding', stem: 'Horse rid', w: 3.664, layer: 'shore', pin: { x: 1492, y: 144 }, art: { x: 1486, y: 38, s: 0.94 }, blurb: 'Stables, riding schools and trails for horses.', card: { title: 'Hill Stables', meta: 'Lessons and trail rides' } },
  { value: 'rowing', stem: 'Row', w: 1.846, layer: 'lake', pin: { x: 1205, y: 40 }, art: { x: 1205, y: 8 }, blurb: 'Calm water and rowing clubs, with tide and current before you push off.', card: { title: 'Mirror Lake', meta: 'Flat water, dock' } },
  { value: 'tabletennis', stem: 'Table tennis', w: 4.847, plain: true, layer: 'shore', pin: { x: 516, y: 98 }, art: { x: 516, y: 46, s: 0.84 }, blurb: 'Tables in parks and clubs. Bring your own bats.', card: { title: 'Park Tables', meta: '2 tables, free' } },
  { value: 'hiking', stem: 'Hik', w: 1.277, layer: 'peaks', pin: { x: 1337, y: 579 }, look: 1200, blurb: 'Summits, viewpoints and waterfalls, rated by the people who walked up.', card: { title: 'Summit Trail', meta: '8.4 km, 640 m climb' } },
  { value: 'soccer', stem: 'Soccer', w: 2.899, plain: true, layer: 'shore', pin: { x: 1492, y: 100 }, art: { x: 1492, y: 40, s: 0.94 }, blurb: 'Fields to play on, from the park next door to a full pitch.', card: { title: 'Meadow Field', meta: 'Grass, open to everyone' } },
], 'blurb', 'title', 'meta');

// where a sport stands: up on a mountain, or on the ground
const spot = (s: HeroSport): [number, number] => (s.pin.y > 200 ? [s.pin.x, s.pin.y] : [s.art?.x ?? s.pin.x, 40]);
const far = (a: number, b: number) => {
  const [p, q] = [spot(HERO_SPORTS[a]), spot(HERO_SPORTS[b])];
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
};
// who is there when number i arrives: i itself, then the ones before it that are not in its way
export function arrive(i: number, there: number[]): number[] {
  return [i, ...there.filter((k) => k !== i && far(k, i) >= ROOM)].slice(0, SHOWN);
}
// the first picture: as if the sports before number 0 had already arrived
export const FIRST = HERO_SPORTS.map((_, k) => k)
  .slice(1)
  .concat(0)
  .reduce<number[]>((there, k) => arrive(k, there), []);

// the same colour, light enough to read as big letters on the dark sky
export function skyColor(hex: string): string {
  const sky = lum([18, 47, 74]);
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let t = 0; t < 1; t += 0.05) {
    const m = c.map((v) => Math.round(v + (255 - v) * t));
    if ((lum(m) + 0.05) / (sky + 0.05) >= 4.6) return `rgb(${m.join(' ')})`;
  }
  return '#ffffff';
}
function lum(c: number[]): number {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
