'use client';

import { useEffect } from 'react';

// Looks after everything on the start page that moves by itself (data-stage). Off screen it gets data-away="true" and
// stops moving, far off screen also data-far="true" and its decoration is not drawn at all (rules in landing.css).
// Without this the browser would keep moving the sea, the fish and all the small pictures while you look at something
// else, and scrolling would stutter.
export default function Motion() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const watch = (key: 'away' | 'far', margin: string) => {
      const obs = new IntersectionObserver(
        (list) => {
          for (const e of list) (e.target as HTMLElement).dataset[key] = String(!e.isIntersecting);
        },
        { rootMargin: margin }
      );
      document.querySelectorAll('[data-stage]').forEach((el) => obs.observe(el));
      return obs;
    };
    const all = [watch('away', '40px 0px'), watch('far', '900px 0px')];
    return () => all.forEach((o) => o.disconnect());
  }, []);
  return null;
}
