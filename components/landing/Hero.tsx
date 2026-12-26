'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Glyph from '@/components/Glyph';
import { activityOf } from '@/lib/activities';
import { Biker, Climber, DiveBoat, Diver, Kayak, Turtle } from '@/components/landing/Actors';
import { usePrefersReducedMotion } from '@/components/landing/hooks';
import { createSea } from '@/components/landing/sea';

// ---------------------------------------------------------------------------
// One landscape, cut in half: mountains above the waterline, the sea below.
// Every activity has a pin in it. The headline stem (Div, Hik, Camp ...) follows the pin
// that is active, and a click on a pin makes it the active one.
//
// How it stays smooth: the landscape is a stack of finished pictures (public/art), and only whole
// layers are moved, which the graphics chip does. One loop (below) moves the layers, the bike and the
// sea, and it sleeps as soon as the scene is off screen.
//
// Scene units: the landscape is 2000 units wide, "x" counts from the left and "y" from the waterline up.
// The CSS variable --u says how many pixels one unit is.
// ---------------------------------------------------------------------------

type Scene = { value: string; stem: string; w: number; blurb: string; pin: { x: number; y: number }; card: { title: string; meta: string }; look?: number };

// look: what a phone puts in the middle of the screen (normally the pin itself)
// w: width of the stem in em (measured from the font), so "ING" always sits right next to the word
const SCENES: Scene[] = [
  { value: 'diving', stem: 'Div', w: 1.25, blurb: 'Reefs, wrecks and walls, and the boat ride from the school to the spot.', pin: { x: 566, y: -52 }, look: 948, card: { title: 'Easy Reef', meta: '12 m deep, beginner friendly' } },
  { value: 'hiking', stem: 'Hik', w: 1.277, blurb: 'Summits, viewpoints and waterfalls, rated by the people who walked up.', pin: { x: 1337, y: 519 }, card: { title: 'Summit Trail', meta: '8.4 km, 640 m climb' } },
  { value: 'camping', stem: 'Camp', w: 2.428, blurb: 'Campsites and huts with reviews, so you know the ground before you pitch.', pin: { x: 286, y: 102 }, card: { title: 'Pine Camp', meta: 'Lakeside, 12 pitches' } },
  { value: 'biking', stem: 'Bik', w: 1.248, blurb: 'Trails and bike parks, plus shops that rent you a bike for the day.', pin: { x: 1706, y: 78 }, card: { title: 'Ridge Loop', meta: '14 km, flowy descent' } },
  { value: 'climbing', stem: 'Climb', w: 2.31, blurb: 'Crags and gyms, with the grade and the people to climb with.', pin: { x: 1584, y: 420 }, card: { title: 'Granite Crag', meta: '40 routes, 5a to 7b' } },
  { value: 'paddling', stem: 'Paddl', w: 2.29, blurb: 'Put-ins and quiet bays for kayaks, canoes and boards.', pin: { x: 1176, y: 50 }, card: { title: 'Calm Bay', meta: 'Sheltered, kayak friendly' } },
];

// the bike trail on the right hill (x, height above the water)
const TRAIL: [number, number][] = [
  [1322, 18.7], [1370, 25.3], [1418, 42.4], [1466, 51.4], [1514, 70.5], [1562, 82.5], [1610, 81.2], [1658, 69.4],
  [1706, 44.3], [1754, 47.5], [1802, 73], [1850, 69.4], [1898, 99.4], [1946, 98.8], [1994, 92.7],
];
function onTrail(p: number) {
  const f = Math.max(0, Math.min(0.9999, p)) * (TRAIL.length - 1);
  const i = Math.floor(f);
  const t = f - i;
  const at = (j: number) => TRAIL[Math.max(0, Math.min(TRAIL.length - 1, j))];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const y = 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t * t + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t * t * t);
  return { x: b[0] + (c[0] - b[0]) * t, y };
}

const css = (vars: Record<string, string | number>) => vars as unknown as CSSProperties;
const at = (x: number, y: number) => css({ '--x': x, '--y': y });

// the same numbers on the server and in the browser: a tiny seeded random generator
const STARS = (() => {
  let s = 21;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  return [0, 1, 2].map(() =>
    Array.from({ length: 46 }, () => ({ x: Math.round(rnd() * 1600), y: Math.round(rnd() ** 1.25 * 560), r: Number((0.5 + rnd() ** 3 * 1.3).toFixed(2)) }))
  );
})();

function Art({ name, high, base, small = 1500, big = 2800, eager }: { name: string; high: number; base: number; small?: number; big?: number; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="hs-art"
      style={css({ '--h': high, '--y': base })}
      src={`/art/${name}.webp`}
      srcSet={`/art/${name}-s.webp ${small}w, /art/${name}.webp ${big}w`}
      sizes="(max-width: 860px) 1000px, 118vw"
      alt=""
      draggable={false}
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
    />
  );
}

export default function Hero() {
  const reduced = usePrefersReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bikeRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [last, setLast] = useState(-1);
  const activeRef = useRef(0);
  const pausedUntil = useRef(0);

  const scene = SCENES[active];
  const activity = activityOf(scene.value);

  function go(i: number) {
    if (i === activeRef.current) return;
    setLast(activeRef.current);
    activeRef.current = i;
    setActive(i);
  }
  function select(i: number) {
    pausedUntil.current = Date.now() + 12000;
    go(i);
  }

  // switch to the next activity every few seconds (a click on a pin pauses this for a while)
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      if (Date.now() < pausedUntil.current || document.hidden || window.scrollY > window.innerHeight) return;
      go((activeRef.current + 1) % SCENES.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [reduced]);

  // the one loop of the scene
  useEffect(() => {
    const hero = heroRef.current;
    const world = worldRef.current;
    const canvas = canvasRef.current;
    if (!hero || !world || !canvas) return;
    const layers = Array.from(world.querySelectorAll<HTMLElement>('[data-m]')).map((el) => ({
      el,
      m: Number(el.dataset.m), // follows the mouse
      s: Number(el.dataset.s ?? 0), // sinks while you scroll
    }));
    const sea = createSea(canvas);

    let unit = 1;
    let vw = 0;
    let left = 0;
    let pan = 0;
    let mx = 0;
    let my = 0;
    let toX = 0;
    let toY = 0;
    let scroll = window.scrollY;
    let raf = 0;
    let before = 0;
    let visible = true;
    let first = true;

    // on narrow screens the landscape is wider than the screen: it slides so the active pin stays in view
    const wantedPan = () => {
      const half = (2000 * unit - vw) / 2;
      if (2000 * unit <= vw || vw > 900) return 0;
      const now = SCENES[activeRef.current];
      const x = (now.look ?? now.pin.x) * unit;
      return Math.max(-half, Math.min(half, half + vw / 2 - x));
    };
    const measure = () => {
      vw = hero.clientWidth;
      unit = world.offsetWidth / 2000;
      left = (vw - world.offsetWidth) / 2;
      const box = canvas.parentElement as HTMLElement;
      sea?.resize({ unit, left: left + pan, width: vw, height: box.clientHeight, above: 46 });
      if (first) pan = wantedPan();
    };

    const draw = (now: number) => {
      const t = now / 1000;
      const dt = before ? Math.min(0.2, t - before) : 0.016;
      before = t;
      // the same speed on every display: move a share of the way that depends on the time passed
      const ease = 1 - Math.exp(-dt * 6);
      mx += (toX - mx) * ease;
      my += (toY - my) * ease;
      scroll += (window.scrollY - scroll) * (1 - Math.exp(-dt * 14));
      pan += (wantedPan() - pan) * (first ? 1 : 1 - Math.exp(-dt * 3.2));
      world.style.transform = `translate3d(${pan.toFixed(2)}px,0,0)`;
      if (frontRef.current) frontRef.current.style.transform = `translate3d(${(pan - mx * 14).toFixed(2)}px,${(-my * 3).toFixed(2)}px,0)`;
      for (const l of layers) {
        l.el.style.transform = `translate3d(${(-mx * l.m).toFixed(2)}px,${(Math.min(scroll, 900) * l.s - my * l.m * 0.22).toFixed(2)}px,0)`;
      }
      if (bikeRef.current) {
        const p = (t * 0.055) % 1;
        const a = onTrail(p);
        const b = onTrail(p + 0.012);
        const tilt = Math.atan2(a.y - b.y, b.x - a.x);
        const fade = Math.min(1, p * 14, (1 - p) * 14);
        bikeRef.current.style.transform = `translate3d(${(a.x * unit).toFixed(2)}px,${(-a.y * unit).toFixed(2)}px,0) rotate(${tilt.toFixed(3)}rad)`;
        bikeRef.current.style.opacity = fade.toFixed(2);
      }
      if (sea) {
        sea.resize({ unit, left: left + pan - mx * 14, width: vw, height: canvas.clientHeight, above: 46 });
        sea.frame(t, dt);
      }
      first = false;
    };
    const loop = (now: number) => {
      draw(now);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    measure();
    const size = new ResizeObserver(() => {
      measure();
      if (reduced) draw(4000);
    });
    size.observe(hero);

    if (reduced) {
      sea?.settle(4);
      draw(4000);
      return () => size.disconnect();
    }

    sea?.settle(performance.now() / 1000);
    const look = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && !raf) {
          before = 0;
          raf = requestAnimationFrame(loop);
        }
      },
      { rootMargin: '80px' }
    );
    look.observe(hero);

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const r = canvas.getBoundingClientRect();
      toX = (e.clientX / window.innerWidth) * 2 - 1;
      toY = (e.clientY / window.innerHeight) * 2 - 1;
      sea?.point((e.clientX - r.left - left - pan) / unit, (e.clientY - r.top) / unit - 46, true);
    };
    const leave = () => {
      toX = toY = 0;
      sea?.point(0, 0, false);
    };
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', leave);
    return () => {
      size.disconnect();
      look.disconnect();
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const pin = (i: number, extra?: ReactNode) => {
    const s = SCENES[i];
    const a = activityOf(s.value);
    return (
      <button
        key={s.value}
        type="button"
        className="hs-pin"
        data-on={i === active}
        data-side={s.pin.x > 1500 ? 'left' : 'right'}
        style={css({ '--x': s.pin.x, '--y': s.pin.y, '--c': a.color, '--i': i })}
        aria-pressed={i === active}
        aria-label={`Show ${a.label.toLowerCase()}`}
        onClick={() => select(i)}
      >
        <i className="hs-pulse" />
        <span className="hs-pin-body">
          <svg viewBox="0 0 48 60" aria-hidden="true">
            <path d="M24 58 C17 46 3 37 3 23.5 A21 21 0 1 1 45 23.5 C45 37 31 46 24 58 Z" fill="var(--c)" stroke="#fff" strokeWidth="3" />
            <path d="M8 19 A17 17 0 0 1 33 8" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <Glyph name={s.value} size={24} width={2.1} />
        </span>
        <span className="hs-card" aria-hidden="true">
          <b>{s.card.title}</b>
          <span>{s.card.meta}</span>
          <em>Example</em>
        </span>
        {extra}
      </button>
    );
  };

  return (
    <section ref={heroRef} className="lp-hero" style={css({ '--accent': activity.color })}>
      {/* ---------- the landscape ---------- */}
      <div className="hs-sky" aria-hidden="true">
        {SCENES.map((s, i) => (
          <i key={s.value} className="hs-tint" data-on={i === active} style={css({ '--c': activityOf(s.value).color })} />
        ))}
        {STARS.map((group, i) => (
          <svg key={i} className="hs-stars" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMin slice" style={css({ '--d': `${-i * 2.3}s` })}>
            {group.map((p, j) => (
              <circle key={j} cx={p.x} cy={p.y} r={p.r} fill="#fff" />
            ))}
          </svg>
        ))}
        <i className="hs-shoot" />
      </div>

      <div ref={worldRef} className="hs-world">
        <div className="hs-layer hs-sunlayer" data-m="3" data-s="0.16" aria-hidden="true">
          <i className="hs-glow" style={at(880, 212)} />
          <i className="hs-sun" style={at(880, 212)} />
        </div>
        <div className="hs-layer" data-m="5" data-s="0.1" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hs-cloud" src="/art/cloud-1.webp" alt="" loading="eager" decoding="async" style={css({ '--x': 330, '--y': 236, '--w': 1050, '--t': '110s' })} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hs-cloud" src="/art/cloud-2.webp" alt="" loading="eager" decoding="async" style={css({ '--x': 1180, '--y': 330, '--w': 900, '--t': '150s' })} />
        </div>
        <div className="hs-layer hs-rise" data-m="6" data-s="0.08" style={css({ '--r': 1 })} aria-hidden="true">
          <Art name="range" high={220.6} base={84} small={1000} big={1800} />
        </div>
        <div className="hs-layer hs-rise" data-m="10" data-s="0.045" style={css({ '--r': 2 })}>
          <Art name="peaks" high={473.1} base={40} eager />
          <span className="hs-flag" style={at(1337, 511)} aria-hidden="true">
            <svg viewBox="0 0 40 44">
              <path d="M4 43V3" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <path className="hs-flag-cloth" d="M5 4 Q15 0 22 5 T38 6 V21 Q30 25 22 20 T5 20 Z" fill="#ff5d5d" />
            </svg>
          </span>
          <span className="hs-climber" style={at(1571, 296)} aria-hidden="true">
            <Climber />
          </span>
          {pin(1)}
          {pin(4)}
        </div>
        <div className="hs-lake" aria-hidden="true" />
        <div className="hs-layer" data-m="12" data-s="0">
          <span className="hs-kayak" style={at(1176, 1)} aria-hidden="true">
            <Kayak />
          </span>
          <span className="hs-boat" style={at(905, -7)} aria-hidden="true">
            <DiveBoat />
          </span>
          {pin(5)}
        </div>
        <div className="hs-layer hs-rise" data-m="14" data-s="0" style={css({ '--r': 3 })}>
          <Art name="shore" high={220} base={-7} eager />
          <span className="hs-fire" style={at(384, 50)} aria-hidden="true">
            <svg viewBox="0 0 40 50">
              <path className="hs-flame" d="M20 48 C6 46 3 34 10 25 C14 19 14 12 18 3 C24 12 36 20 35 34 C34 44 28 48 20 48 Z" fill="#ff8a1f" />
              <path className="hs-flame hs-flame-2" d="M20 48 C12 46 11 38 16 32 C18 28 19 24 20 19 C25 26 30 32 28 40 C27 45 24 48 20 48 Z" fill="#ffe27a" />
            </svg>
          </span>
          <div className="hs-bikebox" aria-hidden="true">
            <div ref={bikeRef} className="hs-bike">
              <Biker />
            </div>
          </div>
          {pin(2)}
          {pin(3)}
        </div>
        <div className="hs-sea" aria-hidden="true" />
        <div className="hs-layer hs-under" data-m="8" data-s="0" aria-hidden="true">
          <Art name="reef-far" high={630} base={0} small={1000} big={1800} />
        </div>
        <div className="hs-layer hs-under" data-m="14" data-s="0" aria-hidden="true">
          <Art name="reef" high={630} base={0} />
        </div>
      </div>

      <div className="hs-water" aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>
      <div ref={frontRef} className="hs-world hs-front">
        <span className="hs-swim hs-turtle" style={at(1236, -372)} aria-hidden="true">
          <Turtle />
        </span>
        <span className="hs-swim hs-diver" style={at(930, -258)} aria-hidden="true">
          <i className="hs-beam" />
          <Diver />
        </span>
        {pin(0)}
      </div>
      <div className="lp-waterline" data-waterline="" aria-hidden="true" />

      {/* ---------- the words ---------- */}
      <div className="lp-hero-text">
        <h1 className="lp-h1" aria-label="Diving, hiking, camping, biking, climbing and paddling">
          <span className="lp-h1-row" aria-hidden="true" style={css({ '--w': scene.w })}>
            {SCENES.map((s, i) => (
              <span key={s.value} className="lp-stem" data-is={i === active ? 'in' : i === last ? 'out' : 'off'} style={{ color: activityOf(s.value).color }}>
                {s.stem.split('').map((ch, k) => (
                  <i key={k} style={css({ '--k': k })}>
                    {ch}
                  </i>
                ))}
              </span>
            ))}
            <span className="lp-ing">ING</span>
          </span>
        </h1>

        <p className="lp-lede">
          One map for diving, hiking, camping, biking, climbing and paddling. Pick your favourites and see only those.
        </p>

        <div className="lp-cta-row">
          <Link href={`/map?activity=${scene.value}`} className="lp-btn lp-btn-primary">
            Open the map
          </Link>
          <Link href="/feed" className="lp-btn lp-btn-ghost">
            Watch the feed
          </Link>
        </div>

        <p key={scene.value} className="lp-blurb" aria-live="polite">
          <strong style={{ color: `color-mix(in srgb, ${activity.color} 62%, #fff)` }}>{activity.label}.</strong> {scene.blurb}
        </p>

        <a href="#worlds" className="lp-cue">
          <span>Scroll to dive</span>
          <i aria-hidden="true" />
        </a>
      </div>
      <div className="hs-below" aria-hidden="true" />
    </section>
  );
}
