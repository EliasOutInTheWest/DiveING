'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { Flame, Orca } from '@/components/landing/Actors';
import { Sport } from '@/components/landing/Sports';
import { arrive, FIRST, HERO_SPORTS, skyColor, type Layer } from '@/components/landing/heroSports';
import { usePrefersReducedMotion } from '@/components/landing/hooks';
import MotionButton from '@/components/landing/MotionButton';
import { createSea } from '@/components/landing/sea';

// ---------------------------------------------------------------------------
// One landscape, cut in half: mountains above the waterline, the sea below.
// The sports come and go in it, a few at a time, each with a pin and a little scene. The headline stem
// (Div, Hik, Tennis ...) follows the pin that is active, and a click on a pin makes it the active one.
//
// How it stays smooth: the landscape is a stack of finished drawings (public/art, made by tools/art), and
// only whole layers are moved, which the graphics chip does. One loop (below) moves the layers, the dot on
// the bike trail and the sea, and it sleeps as soon as the scene is off screen.
//
// Scene units: the landscape is 2000 units wide, "x" counts from the left and "y" from the waterline up.
// The CSS variable --u says how many pixels one unit is.
// Which sport stands where, and in which order they come: heroSports.ts. How they look: Sports.tsx.
// ---------------------------------------------------------------------------

const SCENES = HERO_SPORTS;
const STEP_MS = 3600; // a new sport arrives this often

// the bike trail on the right hill (x, height above the water)
const TRAIL: [number, number][] = [
  [1312, 12], [1390, 50], [1470, 66], [1560, 70], [1640, 60], [1706, 58], [1780, 74], [1860, 92], [1930, 96], [2006, 92],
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

function Art({ name, high, base }: { name: string; high: number; base: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="hs-art" style={css({ '--h': high, '--y': base })} src={`/art/${name}.svg`} alt="" draggable={false} decoding="async" />;
}

export default function Hero() {
  const reduced = usePrefersReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bikeRef = useRef<HTMLDivElement>(null);
  // now: the active sport, last: the one before it (its word is just leaving), there: everybody in the landscape
  const [{ now: active, last, there }, setCast] = useState({ now: 0, last: -1, there: FIRST });
  const activeRef = useRef(0);
  const turn = useRef(0); // how far the round through all sports has come
  const pausedUntil = useRef(0);

  const scene = SCENES[active];
  const activity = activityOf(scene.value);

  function go(i: number) {
    if (i === activeRef.current) return;
    activeRef.current = i;
    setCast((c) => ({ now: i, last: c.now, there: c.there.includes(i) ? c.there : arrive(i, c.there) }));
  }
  function select(i: number) {
    pausedUntil.current = Date.now() + 12000;
    go(i);
  }

  // the next sport arrives every few seconds (a click on a pin pauses this for a while)
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      if (Date.now() < pausedUntil.current || document.hidden || window.scrollY > window.innerHeight) return;
      turn.current = (turn.current + 1) % SCENES.length;
      go(turn.current);
    }, STEP_MS);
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
        const fade = Math.min(1, p * 14, (1 - p) * 14);
        bikeRef.current.style.transform = `translate3d(${(a.x * unit).toFixed(2)}px,${(-a.y * unit).toFixed(2)}px,0)`;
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
        hero.dataset.live = visible ? '1' : '0'; // the little scenes stand still off screen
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

  const isThere = (i: number) => there.includes(i);
  const hasOne = (...values: string[]) => there.some((i) => values.includes(SCENES[i].value)); // for the dots on the trail and on the rope
  const pin = (i: number) => {
    const s = SCENES[i];
    const a = activityOf(s.value);
    return (
      <button
        key={s.value}
        type="button"
        className="hs-pin"
        data-on={i === active}
        data-there={isThere(i)}
        data-side={s.pin.x > 1450 ? 'left' : 'right'}
        style={css({ '--x': s.pin.x, '--y': s.pin.y, '--c': a.color, '--i': there.indexOf(i), ...(s.card_y !== undefined ? { '--card': `${s.card_y}px` } : {}) })}
        aria-pressed={i === active}
        aria-label={`Show ${a.label.toLowerCase()}`}
        onClick={() => select(i)}
      >
        {!s.art && <i className="hs-pulse" />}
        <span className="hs-pin-body">
          <svg viewBox="0 0 48 60" aria-hidden="true">
            <path d="M24 58 C17 46 3 37 3 23.5 A21 21 0 1 1 45 23.5 C45 37 31 46 24 58 Z" fill="var(--c)" stroke="#fff" strokeWidth="3" />
            <circle cx="24" cy="23.5" r="14.5" fill="#fff" />
          </svg>
          <Glyph name={s.value} size={20} width={2.5} />
        </span>
        <span className="hs-card" aria-hidden="true">
          <b>{s.card.title}</b>
          <span>{s.card.meta}</span>
          <em>Example</em>
        </span>
      </button>
    );
  };
  // everything that belongs to one layer of the landscape: first the little scenes, then the pins
  const sports = (layer: Layer) => (
    <>
      {SCENES.map(
        (s, i) =>
          s.art &&
          (s.artLayer ?? s.layer) === layer && (
            <span key={s.value} className="hs-prop" data-there={isThere(i)} style={css({ '--x': s.art.x, '--y': s.art.y, '--s': s.art.s ?? 1 })} aria-hidden="true">
              <Sport value={s.value} />
            </span>
          )
      )}
      {SCENES.map((s, i) => s.layer === layer && pin(i))}
    </>
  );

  return (
    <section ref={heroRef} className="lp-hero" style={css({ '--accent': activity.color })}>
      {/* ---------- the landscape ---------- */}
      <div className="hs-sky" aria-hidden="true">
        {[last, active].map(
          (i) => i >= 0 && <i key={SCENES[i].value} className="hs-tint" data-is={i === active ? 'in' : 'out'} style={css({ '--c': activityOf(SCENES[i].value).color })} />
        )}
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
          <i className="hs-ring" style={at(880, 212)} />
          <i className="hs-ring hs-ring-2" style={at(880, 212)} />
          <i className="hs-sun" style={at(880, 212)} />
        </div>
        <div className="hs-layer" data-m="5" data-s="0.1" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hs-cloud" src="/art/cloud-1.svg" alt="" loading="eager" decoding="async" style={css({ '--x': 560, '--y': 270, '--w': 900, '--t': '110s' })} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hs-cloud" src="/art/cloud-2.svg" alt="" loading="eager" decoding="async" style={css({ '--x': 1080, '--y': 430, '--w': 900, '--t': '150s' })} />
          <span className="hs-birds" style={at(1010, 400)}>
            <svg viewBox="0 0 120 50">
              {[[20, 14, 1], [58, 30, 0.8], [88, 10, 0.7]].map(([x, y, k], i) => (
                <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
                  <path className="hs-bird" style={{ animationDelay: `${-i * 0.37}s` }} d="M-16 -5Q-8 -9 0 0Q8 -9 16 -5Q8 -5 0 5Q-8 -5 -16 -5Z" fill="#0d2f45" />
                </g>
              ))}
            </svg>
          </span>
        </div>
        <div className="hs-layer hs-rise" data-m="6" data-s="0.08" style={css({ '--r': 1 })} aria-hidden="true">
          <Art name="range" high={260} base={40} />
        </div>
        <div className="hs-layer hs-rise" data-m="10" data-s="0.045" style={css({ '--r': 2 })}>
          <Art name="peaks" high={530} base={40} />
          <span className="hs-flag" style={at(1337, 547)} aria-hidden="true">
            <svg viewBox="0 0 40 44">
              <path d="M4 43V3" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <path className="hs-flag-cloth" d="M5 4L34 13 5 22Z" fill="#ff6b6b" />
            </svg>
          </span>
          <i className="hs-dot hs-climber" data-there={hasOne('climbing')} style={at(1578, 290)} aria-hidden="true" />
          {sports('peaks')}
        </div>
        <div className="hs-lake" aria-hidden="true" />
        <div className="hs-layer" data-m="12" data-s="0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hs-island" src="/art/island.svg" alt="" decoding="async" style={at(1010, -6)} />
          {sports('lake')}
        </div>
        <div className="hs-layer hs-rise" data-m="14" data-s="0" style={css({ '--r': 3 })}>
          <Art name="shore" high={230} base={-4} />
          <i className="hs-beam" style={at(646, 115)} aria-hidden="true" />
          <span className="hs-fire" style={at(384, 45)} aria-hidden="true">
            <Flame />
          </span>
          <div className="hs-bikebox" aria-hidden="true">
            <div ref={bikeRef} className="hs-bike">
              <i className="hs-dot" data-there={hasOne('biking', 'running', 'riding')} />
            </div>
          </div>
          {sports('shore')}
        </div>
        <div className="hs-sea" aria-hidden="true" />
        <div className="hs-layer hs-under" data-m="8" data-s="0" aria-hidden="true">
          <Art name="reef-far" high={600} base={0} />
        </div>
        <div className="hs-layer hs-under" data-m="14" data-s="0" aria-hidden="true">
          <Art name="reef" high={600} base={0} />
        </div>
      </div>

      <div className="hs-water" aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>
      <div ref={frontRef} className="hs-world hs-front">
        <span className="hs-swim hs-orca" style={at(860, -300)} aria-hidden="true">
          <Orca />
        </span>
        <span className="hs-swim hs-calf" style={at(790, -370)} aria-hidden="true">
          <Orca />
        </span>
        {sports('front')}
      </div>
      <div className="lp-waterline" data-waterline="" aria-hidden="true" />

      {/* ---------- the words ---------- */}
      <div className="lp-hero-text">
        <h1 className="lp-h1" aria-label="Diving, hiking, camping, tennis, volleyball and many more sports">
          <span className="lp-h1-row" aria-hidden="true" style={css({ '--w': scene.w, '--ing': scene.plain ? 0.03 : 1.47 })}>
            {[last, active].map(
              (i) =>
                i >= 0 && (
                  <span key={SCENES[i].value} className="lp-stem" data-is={last < 0 ? 'first' : i === active ? 'in' : 'out'} style={{ color: skyColor(activityOf(SCENES[i].value).color) }}>
                    {SCENES[i].stem.split('').map((ch, k) => (
                      <i key={k} style={css({ '--k': k })}>
                        {ch === ' ' ? '\u00a0' : ch}
                      </i>
                    ))}
                  </span>
                )
            )}
            <span className="lp-ing" data-off={!!scene.plain}>
              ING
            </span>
          </span>
        </h1>

        <p className="lp-lede">
          One map for diving, hiking, camping, tennis, volleyball and {ACTIVITIES.length - 5} more sports. <span>Pick your favourites and see only those.</span>
        </p>

        <div className="lp-cta-row">
          <Link href="/map" className="lp-btn lp-btn-primary">
            Open the map
          </Link>
          <Link href="/feed" className="lp-btn lp-btn-ghost">
            Watch the feed
          </Link>
        </div>

        <p key={scene.value} className="lp-blurb">
          <strong style={{ color: skyColor(activity.color) }}>{activity.label}.</strong> <span className="lp-blurb-text">{scene.blurb} </span>
          <Link href={`/map?activity=${scene.value}`} aria-label={`Show on the map: ${activity.label.toLowerCase()}`}>
            Show on the map
          </Link>
        </p>

        <MotionButton />

        <a href="#worlds" className="lp-cue">
          <span>Scroll to dive</span>
          <i aria-hidden="true" />
        </a>
      </div>
      <div className="hs-below" aria-hidden="true" />
    </section>
  );
}
