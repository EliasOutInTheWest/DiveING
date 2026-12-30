'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import WorldScene, { FOCUS } from '@/components/landing/WorldScene';
import { activityOf } from '@/lib/activities';
import { live, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// Every sport has a panel, eight in a row. x and y: which part of the picture the open panel shows, in percent
// (x: 41 to 59, small = the left side of the picture; y: 0 = top, 100 = bottom),
// so the words at the bottom left do not cover the thing to look at.
type World = { value: string; text: string; x: number; y: number; name?: string };

const ROWS: { title: string; start: number; worlds: World[] }[] = live([
  {
    title: 'On and in the water',
    start: 0,
    worlds: [
      { value: 'diving', text: 'Dive spots, wrecks, dive schools and the boat routes that lead to them.', x: 52, y: 62 },
      { value: 'snorkeling', text: 'Shallow reefs and clear bays, with waves, tide and current.', x: 53, y: 48 },
      { value: 'swimming', text: 'Beaches, lakes and pools. At the sea with waves, tide and water temperature.', x: 50, y: 100 },
      { value: 'rowing', text: 'Flat water, boathouses and rowing clubs.', x: 55, y: 88 },
      { value: 'paddling', text: 'Kayak and canoe spots, and boat rentals.', x: 43, y: 62 },
      { value: 'surfing', text: 'Surf breaks and schools, with wave height, period and wind.', x: 40, y: 62 },
      { value: 'sailing', text: 'Harbours, sailing schools and rentals, with wind and gusts.', x: 43, y: 46 },
      { value: 'fishing', text: 'Piers, lakes and tackle shops, with the hours of high tide.', x: 43, y: 78 },
    ],
  },
  {
    title: 'Mountains, trails and snow',
    start: 3,
    worlds: [
      { value: 'hiking', text: 'Viewpoints, peaks, waterfalls and trailheads, plus outdoor shops and guides.', x: 51, y: 62 },
      { value: 'camping', text: 'Campsites, caravan sites and mountain huts.', x: 42, y: 80 },
      { value: 'biking', text: 'Bike parks, mountain bike spots, bike shops and rentals.', x: 51, y: 62 },
      { value: 'climbing', text: 'Crags and climbing gyms.', x: 43, y: 40 },
      { value: 'running', text: 'Tracks and running clubs, with surface and lights.', x: 43, y: 100 },
      { value: 'riding', text: 'Riding schools, stables and trails for horses.', x: 49, y: 30 },
      { value: 'skiing', text: 'Ski areas and rentals, with the weather for the next seven days.', x: 56, y: 62 },
      { value: 'iceskating', text: 'Ice rinks, inside and outside.', x: 43, y: 92 },
    ],
  },
  {
    title: 'Courts, fields and parks',
    start: 6,
    worlds: [
      { value: 'tennis', name: 'Tennis', text: 'Tennis and pickleball courts, with surface, lights and the number of courts.', x: 57, y: 62 },
      { value: 'volleyball', text: 'Beach courts and halls, with surface and lights.', x: 46, y: 70 },
      { value: 'basketball', text: 'Courts and single hoops, with surface and lights.', x: 46, y: 4 },
      { value: 'soccer', text: 'Fields, small pitches and clubs. Grass or turf is in the details.', x: 44, y: 92 },
      { value: 'baseball', text: 'Baseball and softball fields.', x: 48, y: 100 },
      { value: 'tabletennis', text: 'Tables in parks and clubs with a hall.', x: 44, y: 72 },
      { value: 'golf', text: 'Golf courses and clubs, with the number of holes.', x: 56, y: 62 },
      { value: 'skateboarding', text: 'Skateparks, ramps and skate shops.', x: 56, y: 86 },
    ],
  },
], 'title', 'text', 'name');

export default function Worlds() {
  useLang();
  // small screens: every row is a strip of cards to swipe, all of them open
  const [cards, setCards] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(max-width: 860px)');
    const on = () => setCards(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return (
    <div className="lp-world-rows">
      {ROWS.map((r) => (
        <Row key={r.title} {...r} cards={cards} />
      ))}
    </div>
  );
}

// One row. All eight panels are as wide as an open one and lie on top of each other like cards, so a closed one is
// simply covered by the next. Opening one only slides the others to the side (landing.css): nothing is measured or
// painted again, the graphics chip does it alone.
const HOVER_MS = 80; // a mouse that only passes by, or a page that scrolls below it, opens nothing
function Row({ title, start, worlds, cards }: (typeof ROWS)[number] & { cards: boolean }) {
  useLang();
  const [open, setOpen] = useState(start);
  const hover = useRef(0);
  const leave = () => window.clearTimeout(hover.current);
  const enter = (i: number) => {
    leave();
    hover.current = window.setTimeout(() => setOpen(i), HOVER_MS);
  };
  useEffect(() => leave, []);

  return (
    <section aria-label={title}>
      <h3 className="lp-world-row">{title}</h3>
      <div className="lp-worlds" data-stage="">
        {worlds.map((w, i) => {
          const a = activityOf(w.value);
          const label = w.name ?? a.label;
          const isOpen = i === open;
          const shown = isOpen || cards;
          return (
            <article
              key={w.value}
              className="lp-world"
              data-open={isOpen}
              style={{ '--f': FOCUS[w.value], '--o': w.x, '--y': w.y / 100, '--c': a.color, '--i': i, '--after': i > open ? 1 : 0 } as CSSProperties}
              tabIndex={cards ? undefined : 0}
              aria-label={a.label}
              onPointerEnter={(e) => e.pointerType === 'mouse' && enter(i)}
              onPointerLeave={leave}
              onFocus={() => setOpen(i)}
              onClick={() => setOpen(i)}
            >
              {i > 0 && <i className="lp-world-cap" aria-hidden="true" />}
              <div className="lp-world-in">
                <WorldScene act={w.value} />
                <span className="lp-world-ico" aria-hidden="true">
                  <Glyph name={w.value} size={24} />
                </span>
                <span className="lp-world-name lp-display" aria-hidden={shown}>
                  {label}
                </span>
                <div className="lp-world-body" aria-hidden={!shown}>
                  <h4 className="lp-display">{label}</h4>
                  <p>{w.text}</p>
                  <Link href={`/map?activity=${w.value}`} tabIndex={shown ? 0 : -1} aria-label={tr('Show on the map: {label}', { label: a.label })} className="lp-btn lp-btn-light">
                    {tr('Show on the map')}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
