'use client';

import { useState } from 'react';
import { photoSet, photoUrl, PHOTOS } from '@/lib/photos-landing';

// A landing photo that fills its box. If it cannot load, the box keeps its colour instead of a broken picture.
export default function Photo({ name, sizes, widths = [640, 1080, 1600, 2200], ratio, eager = false, alt }: { name: string; sizes: string; widths?: number[]; ratio?: number; eager?: boolean; alt?: string }) {
  const p = PHOTOS[name];
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl(p, widths[1] ?? widths[0], ratio ? Math.round((widths[1] ?? widths[0]) * ratio) : undefined)}
      srcSet={photoSet(p, widths, ratio)}
      sizes={sizes}
      alt={alt ?? p.alt}
      style={{ objectPosition: p.pos }}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
