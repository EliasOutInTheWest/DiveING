'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { PLACES } from '@/lib/island';
import type { IslandHandle } from '@/components/landing/IslandScene';

// The opening: one island as a 3D relief model with six places on it. Choosing an activity
// (or waiting) flies the camera there, changes the light, and swaps the first half of the word.
// The word always fills the same line: short words are stretched, long ones squeezed (wdth).
type Scene = { value: string; stem: string; wdth: number; sky: string; ink: string; blurb: string };

const SCENES: Scene[] = [
  { value: 'diving', stem: 'Div', wdth: 124, sky: '#8fd3ea', ink: '#0e2a3f', blurb: 'Reefs, wrecks and dive schools, with the boat route that takes you there.' },
  { value: 'hiking', stem: 'Hik', wdth: 123, sky: '#d5e8a6', ink: '#17301c', blurb: 'Summits, viewpoints and waterfalls, rated by the people who walked up.' },
  { value: 'camping', stem: 'Camp', wdth: 88.6, sky: '#1d2a57', ink: '#fff3d6', blurb: 'Campsites and huts with reviews, so you know the ground before you pitch.' },
  { value: 'biking', stem: 'Bik', wdth: 124, sky: '#ffc94d', ink: '#3a2206', blurb: 'Trails and bike parks, plus shops that rent you a bike for the day.' },
  { value: 'climbing', stem: 'Climb', wdth: 90, sky: '#f7a48b', ink: '#41110a', blurb: 'Crags and gyms, and people to share a rope with.' },
  { value: 'paddling', stem: 'Paddl', wdth: 89.3, sky: '#bfe8dc', ink: '#0b3a35', blurb: 'Quiet bays and put-ins for kayaks, canoes and boards.' },
];
const STAY_MS = 7000;

export default function Hero() {
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pinEls = useRef(new Map<string, HTMLElement>());
  const island = useRef<IslandHandle | null>(null);
  const activeRef = useRef('diving');
  const [active, setActive] = useState('diving');
  const [state, setState] = useState<'wait' | 'on' | 'flat'>('wait');
  const [playing, setPlaying] = useState(true);

  const scene = SCENES.find((s) => s.value === active) ?? SCENES[0];
  const activity = activityOf(active);

  // build the model once the page is up (three.js is loaded separately, the words never wait for it)
  useEffect(() => {
    let gone = false;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) setPlaying(false);
    const cleanup: (() => void)[] = [];
    (async () => {
      try {
        const { createIsland } = await import('@/components/landing/IslandScene');
        if (gone || !canvas.current || !host.current) return;
        const handle = createIsland({ canvas: canvas.current, host: host.current, pins: pinEls.current, start: activeRef.current, still });
        island.current = handle;
        const ro = new ResizeObserver(() => handle.resize());
        ro.observe(host.current);
        const io = new IntersectionObserver(([e]) => handle.setVisible(e.isIntersecting && !document.hidden));
        io.observe(host.current);
        cleanup.push(() => ro.disconnect(), () => io.disconnect(), () => handle.dispose());
        setState('on');
      } catch (e) {
        console.warn('3D model not available:', e); // no WebGL: show a picture of the model
        if (!gone) setState('flat');
      }
    })();
    return () => {
      gone = true;
      cleanup.forEach((f) => f());
      island.current = null;
    };
  }, []);

  const go = useCallback((value: string) => {
    activeRef.current = value;
    setActive(value);
    island.current?.go(value);
  }, []);

  // travel on by itself until somebody chooses a place or presses pause
  useEffect(() => {
    if (!playing || state === 'wait') return;
    const t = window.setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight * 0.6) return; // nobody is looking
      const i = SCENES.findIndex((s) => s.value === active);
      go(SCENES[(i + 1) % SCENES.length].value);
    }, STAY_MS);
    return () => window.clearInterval(t);
  }, [active, playing, state, go]);

  function choose(value: string) {
    setPlaying(false);
    go(value);
  }

  return (
    <section
      ref={host}
      className="lp-hero"
      data-state={state}
      style={{ '--ink': scene.ink, '--act': activity.color, '--sky': scene.sky } as CSSProperties}
    >
      <h1 className="lp-word" aria-label="DiveING: diving, hiking, camping, biking, climbing and paddling">
        <span aria-hidden="true" key={scene.value} style={{ fontVariationSettings: `'wdth' ${scene.wdth}, 'wght' 860` }}>
          {scene.stem}
          <i>ING</i>
        </span>
      </h1>

      <div className="lp-model">
        <canvas ref={canvas} aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {state === 'flat' && <img src={`/landing/${active}.webp`} alt="" className="lp-model-flat" />}
        {state === 'on' &&
          ACTIVITIES.map((a) => (
            <button
              key={a.value}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              ref={(el) => {
                if (el) pinEls.current.set(a.value, el);
                else pinEls.current.delete(a.value);
              }}
              onClick={() => choose(a.value)}
              className="lp-pin"
              data-active={a.value === active}
              style={{ '--act': a.color } as CSSProperties}
            >
              <span className="lp-pin-in">
                <Glyph name={a.value} size={20} width={2.2} />
                <b>{PLACES[a.value].name}</b>
              </span>
            </button>
          ))}
      </div>

      <div className="lp-hero-say">
        <p className="lp-hero-lead">One map for six kinds of adventure. Choose yours and only those spots stay on it.</p>
        <p className="lp-hero-blurb">{scene.blurb}</p>
        <div className="lp-hero-cta">
          <Link href={`/map?activity=${active}`} className="lp-btn lp-btn-main">
            Show {activity.label.toLowerCase()} on the map
          </Link>
          <Link href="/map" className="lp-btn lp-btn-line">
            Show everything
          </Link>
        </div>
      </div>

      <div className="lp-places" role="group" aria-label="Choose an activity">
        {ACTIVITIES.map((a) => (
          <button key={a.value} type="button" aria-pressed={a.value === active} onClick={() => choose(a.value)} style={{ '--act': a.color } as CSSProperties}>
            <Glyph name={a.value} size={24} />
            <span>{a.label}</span>
          </button>
        ))}
        <button type="button" className="lp-places-play" onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Stop the tour' : 'Start the tour'} title={playing ? 'Stop the tour' : 'Start the tour'}>
          <Glyph name={playing ? 'pause' : 'play'} size={18} width={2.4} />
        </button>
      </div>
    </section>
  );
}
