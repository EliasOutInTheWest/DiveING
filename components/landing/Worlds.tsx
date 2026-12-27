'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import WorldScene, { FOCUS } from '@/components/landing/WorldScene';
import { COURT_ACTIVITIES, MAIN_ACTIVITIES } from '@/lib/activities';

// the six big activities, and one world for all courts and fields
const WORLDS = [
  ...MAIN_ACTIVITIES.map((a) => ({ value: a.value, label: a.label, color: a.color, icon: a.value, link: a.value })),
  { value: 'courts', label: 'Courts', color: '#2466bf', icon: 'tennis', link: COURT_ACTIVITIES.map((a) => a.value).join(',') },
];

// what you find in each world
const INSIDE: Record<string, string> = {
  diving: 'Dive spots, wrecks, dive schools and the boat routes that lead to them.',
  hiking: 'Viewpoints, peaks, waterfalls and trailheads, plus outdoor shops and guides.',
  camping: 'Campsites, caravan sites and mountain huts.',
  biking: 'Bike parks, mountain bike spots, bike shops and rentals.',
  climbing: 'Crags and climbing gyms.',
  paddling: 'Kayak and canoe spots, and boat rentals.',
  courts: 'Tennis, volleyball, basketball, soccer, pickleball and more, with surface and lights.',
};

// which part of the picture is in the middle of the open panel (percent), so the words never cover the figures
const OPEN: Record<string, number> = { diving: 52, hiking: 51, camping: 42, biking: 51, climbing: 43, paddling: 43, courts: 57 };

// Seven panels. The open one grows and shows what is inside. The pictures only move while they are on screen.
export default function Worlds() {
  const [open, setOpen] = useState(0);
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const obs = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className="lp-worlds" data-live={near}>
      {WORLDS.map((a, i) => {
        const isOpen = i === open;
        return (
          <article
            key={a.value}
            className="lp-world"
            data-open={isOpen}
            style={{ '--f': FOCUS[a.value], '--o': OPEN[a.value], '--c': a.color } as CSSProperties}
            tabIndex={0}
            aria-label={a.label}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(i)}
            onFocus={() => setOpen(i)}
            onClick={() => setOpen(i)}
          >
            <WorldScene act={a.value} />
            <span className="lp-world-ico" aria-hidden="true">
              <Glyph name={a.icon} size={26} />
            </span>
            <span className="lp-world-name lp-display" aria-hidden={isOpen}>
              {a.label}
            </span>
            <div className="lp-world-body" aria-hidden={!isOpen}>
              <h3 className="lp-display">{a.label}</h3>
              <p>{INSIDE[a.value]}</p>
              <Link href={`/map?activity=${a.link}`} tabIndex={isOpen ? 0 : -1} className="lp-btn lp-btn-light">
                Show {a.label.toLowerCase()} on the map
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
