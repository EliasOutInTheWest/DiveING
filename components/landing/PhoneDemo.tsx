'use client';

import { useState } from 'react';
import Glyph from '@/components/Glyph';

// Example posts for the feed preview. The pictures are renderings of the example island, nothing comes from the database.
const POSTS = [
  { act: 'camping', user: 'ava', text: 'Fire, stars, nobody else here.', spot: 'Pine Camp', likes: 87 },
  { act: 'diving', user: 'mika', text: 'Calm morning, 12 m, the reef was glowing.', spot: 'Easy Reef', likes: 128 },
  { act: 'climbing', user: 'noor', text: 'Third try, finally the top.', spot: 'Granite Crag', likes: 164 },
  { act: 'biking', user: 'leo', text: 'The last descent, six minutes of flow.', spot: 'Ridge Loop', likes: 215 },
];

export default function PhoneDemo() {
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  return (
    <div className="lp-posts" role="group" aria-label="Example posts from the feed, scroll sideways for more">
      {POSTS.map((p) => (
        <article key={p.user} className="lp-post">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/landing/post-${p.act}.webp`} alt={`Example picture: ${p.spot}`} width={540} height={750} loading="lazy" />
          <div className="lp-post-text">
            <b>@{p.user}</b>
            <p>{p.text}</p>
            <span>
              <Glyph name={p.act} size={16} /> {p.spot}
            </span>
          </div>
          <button type="button" aria-pressed={!!liked[p.user]} aria-label={`Like the post of ${p.user}`} onClick={() => setLiked((l) => ({ ...l, [p.user]: !l[p.user] }))}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d="M12 20.5C5 15.5 2.5 12 2.5 8.5A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.5 1.9c0 3.5-2.5 7-9.5 12Z" />
            </svg>
            {p.likes + (liked[p.user] ? 1 : 0)}
          </button>
        </article>
      ))}
    </div>
  );
}
