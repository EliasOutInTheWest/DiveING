// The photos of the start page: one per activity, all under the free Unsplash License
// (https://unsplash.com/license). They load from Unsplash's own servers, as Unsplash asks for.
// To use your own picture: put it in /public/landing and write its path in `src`, e.g. '/landing/diving.jpg'.
export type LandingPhoto = { src: string; by: string; page: string; alt: string; pos: string; tint: string };

export const PHOTOS: Record<string, LandingPhoto> = {
  diving: {
    src: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5',
    by: 'Sebastian Pena Lambarri',
    page: 'https://unsplash.com/photos/7i5HMCGupVw',
    alt: 'Two scuba divers above a reef in the Maldives',
    pos: '50% 50%',
    tint: '#0b5b7d',
  },
  hiking: {
    src: 'https://images.unsplash.com/photo-1747143295749-ecb1772a3c2d',
    by: 'simon',
    page: 'https://unsplash.com/photos/hiker-enjoys-stunning-mountain-views-lhlPGdSY3os',
    alt: 'A hiker with a red backpack on a mountain path above the Traunsee, Austria',
    pos: '50% 55%',
    tint: '#3d5a4a',
  },
  camping: {
    src: 'https://images.unsplash.com/photo-1475016752167-ae275e11b25d',
    by: 'Hector Argüello Canals',
    page: 'https://unsplash.com/photos/photography-of-lighted-tent-on-field-Sb_znsK7x_Q',
    alt: 'A lit tent under a night sky full of stars',
    pos: '50% 70%',
    tint: '#1c2850',
  },
  biking: {
    src: 'https://images.unsplash.com/photo-1652361561601-8e1fb5ff80ef',
    by: 'Tim Foster',
    page: 'https://unsplash.com/photos/a-man-riding-a-bike-down-a-dirt-road-in-a-forest-QXjo6mF6Ke0',
    alt: 'A mountain biker on a flow trail in a forest in Nova Scotia',
    pos: '50% 50%',
    tint: '#33432b',
  },
  climbing: {
    src: 'https://images.unsplash.com/photo-1751515512049-91a0114242ac',
    by: 'Matt Palmer',
    page: 'https://unsplash.com/photos/a-rock-climber-ascends-a-gigantic-cliff-face-ACdBYLwnJlA',
    alt: 'A climber on the basalt columns of kunanyi / Mount Wellington, Tasmania',
    pos: '50% 45%',
    tint: '#54413c',
  },
  paddling: {
    src: 'https://images.unsplash.com/photo-1745675790637-121b6c7ac62f',
    by: 'Joshua Woroniecki',
    page: 'https://unsplash.com/photos/kayaking-on-a-serene-lake-surrounded-by-mountains-f03nOKdajMQ',
    alt: 'Kayaking on Emerald Lake, British Columbia',
    pos: '50% 60%',
    tint: '#1f6a6b',
  },
};

// The same photo in a given size (Unsplash cuts and compresses it)
export function photoUrl(p: LandingPhoto, w: number, h?: number) {
  if (!p.src.startsWith('http')) return p.src;
  return `${p.src}?auto=format&fit=crop&q=72&w=${w}${h ? `&h=${h}` : ''}`;
}
export const photoSet = (p: LandingPhoto, sizes: number[], ratio?: number) =>
  p.src.startsWith('http') ? sizes.map((w) => `${photoUrl(p, w, ratio ? Math.round(w * ratio) : undefined)} ${w}w`).join(', ') : undefined;
