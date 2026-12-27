'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import Heart from '@/components/Heart';
import WorldScene, { FOCUS } from '@/components/landing/WorldScene';
import { usePrefersReducedMotion } from '@/components/landing/hooks';

// Example posts for the phone preview. Nothing here comes from the database.
const POSTS = [
  { act: 'diving', user: 'mika', text: 'Calm morning, 12 m, the kelp was glowing.', spot: 'Easy Reef', likes: 128 },
  { act: 'hiking', user: 'jonas', text: 'First light on the summit.', spot: 'Summit Trail', likes: 342 },
  { act: 'camping', user: 'ava', text: 'Fire, stars, nobody else here.', spot: 'Pine Camp', likes: 87 },
  { act: 'biking', user: 'leo', text: 'The last descent, 6 minutes of flow.', spot: 'Ridge Loop', likes: 215 },
];
const SLIDE_MS = 4200;

export default function PhoneDemo() {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.2 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !live) return;
    const t = window.setTimeout(() => setIndex((v) => (v + 1) % POSTS.length), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [index, reduced, live]);

  return (
    <div ref={ref} className="lp-phone" data-live={live} role="img" aria-label="Example of the feed: full-screen photos and videos you swipe through">
      <div className="lp-phone-screen">
        <div className="lp-phone-dots" aria-hidden="true">
          {POSTS.map((_, i) => (
            <button key={i} type="button" tabIndex={-1} onClick={() => setIndex(i)} className={i === index ? 'on' : ''} />
          ))}
        </div>
        <div className="lp-track" style={{ transform: `translate3d(0,-${index * 100}%,0)` }}>
          {POSTS.map((p, i) => (
            <div key={p.user} className="lp-slide" data-on={i === index} style={{ '--f': FOCUS[p.act] } as CSSProperties}>
              <WorldScene act={p.act} />
              <div className="lp-slide-rail" aria-hidden="true">
                <span className="lp-heart">
                  <Heart />
                  <i>{p.likes}</i>
                </span>
                <span className="lp-pinbtn">
                  <Glyph name="pin" size={24} />
                </span>
              </div>
              <span className="lp-burst" aria-hidden="true">
                <Heart size={96} />
              </span>
              <div className="lp-slide-text">
                <b>@{p.user}</b>
                <p>{p.text}</p>
                <span>
                  <Glyph name={p.act} size={13} width={2.2} /> {p.spot}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="lp-phone-notch" aria-hidden="true" />
    </div>
  );
}
