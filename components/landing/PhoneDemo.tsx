'use client';

import { useState } from 'react';
import Glyph from '@/components/Glyph';
import Photo from '@/components/landing/Photo';
import { PHOTOS } from '@/lib/photos-landing';

// Example posts for the feed preview. Names and texts are made up, nothing comes from the database.
const POSTS = [
  { act: 'paddling', user: 'mika', text: 'First light, flat water, nobody else out.', likes: 128 },
  { act: 'climbing', user: 'noor', text: 'Third try, finally the top.', likes: 164 },
  { act: 'camping', user: 'ava', text: 'Best hotel room of the year.', likes: 287 },
  { act: 'biking', user: 'leo', text: 'Six minutes of pure flow.', likes: 215 },
];

export default function PhoneDemo() {
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  return (
    <div className="lp-posts" role="group" aria-label="Example posts, scroll sideways for more">
      {POSTS.map((p) => (
        <article key={p.user} className="lp-post" style={{ background: PHOTOS[p.act].tint }}>
          <Photo name={p.act} sizes="(max-width: 900px) 74vw, 300px" widths={[420, 640, 900]} ratio={1.45} />
          <div className="lp-post-text">
            <b>@{p.user}</b>
            <p>{p.text}</p>
          </div>
          <button type="button" aria-pressed={!!liked[p.user]} aria-label={`Like the post of ${p.user}`} onClick={() => setLiked((l) => ({ ...l, [p.user]: !l[p.user] }))}>
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <path d="M12 20.5C5 15.5 2.5 12 2.5 8.5A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.5 1.9c0 3.5-2.5 7-9.5 12Z" />
            </svg>
            {p.likes + (liked[p.user] ? 1 : 0)}
          </button>
          <span className="lp-post-act">
            <Glyph name={p.act} size={18} />
          </span>
        </article>
      ))}
    </div>
  );
}
