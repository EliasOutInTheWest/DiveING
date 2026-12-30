'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Glyph from '@/components/Glyph';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { Flame, Orca } from '@/components/landing/Actors';
import Layers from '@/components/landing/Layers';
import { Sport } from '@/components/landing/Sports';
import { arrive, FIRST, headline, HERO_SPORTS, skyColor, type Layer } from '@/components/landing/heroSports';
import { openSea } from '@/components/landing/openSea';
import { lower, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

// ---------------------------------------------------------------------------
// One landscape, cut in half: mountains above the waterline, the sea below.
// The sports come and go in it, a few at a time, each with a pin and a little scene. The headline stem
// (Div, Hik, Tennis ...) follows the pin that is active, and a click on a pin makes it the active one.
//
// How it stays smooth: the landscape is a stack of finished drawings (public/art, made by tools/art), and
// only whole layers are moved, which the graphics chip does. What moves all the time is a CSS animation or
// the sea, which has a process of its own (sea.ts). The loop below only runs while the layers follow the mouse
// or the scrolling and then stops again. No filters, masks or live blur.
//
// Scene units: the landscape is 2000 units wide, "x" counts from the left and "y" from the waterline up.
// The CSS variable --u says how many pixels one unit is.
// Which sport stands where, and in which order they come: heroSports.ts. How they look: Sports.tsx.
// ---------------------------------------------------------------------------

const SCENES = HERO_SPORTS;
const STEP_MS = 3600; // a new sport arrives this often

const css = (vars: Record<string, string | number>) => vars as unknown as CSSProperties;
const at = (x: number, y: number) => css({ '--x': x, '--y': y });

// the same numbers on the server and in the browser: a tiny seeded random generator
const STARS = (() => {
  let s = 21;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  return Array.from({ length: 120 }, () => ({ x: Math.round(rnd() * 1600), y: Math.round(rnd() ** 1.25 * 560), r: Number((0.5 + rnd() ** 3 * 1.3).toFixed(2)) }))
    // fainter towards the horizon
    .map((p) => ({ ...p, o: Number((0.72 * Math.min(1, Math.max(0, (644 - p.y) / 364))).toFixed(2)) }));
})();
// where a star twinkles, in percent of the sky; on the right, away from the words
const TWINKLE = [[47, 9], [56, 22], [63, 7], [69, 29], [76, 14], [84, 24], [91, 8], [96, 31], [38, 5]];

function Art({ name, high, base }: { name: string; high: number; base: number }) {
  useLang();
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="hs-art" style={css({ '--h': high, '--y': base })} src={`/art/${name}.svg`} alt="" draggable={false} decoding="async" />;
}

export default function Hero() {
  useLang();
  const heroRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const seaRef = useRef<HTMLDivElement>(null);
  const wake = useRef<() => void>(() => {});
  // now: the active sport, last: the one before it (its word is just leaving), there: everybody in the landscape
  const [{ now: active, last, there }, setCast] = useState({ now: 0, last: -1, there: FIRST });
  const activeRef = useRef(0);
  const turn = useRef(0); // how far the round through all sports has come
  const pausedUntil = useRef(0);

  const scene = SCENES[active];
  const word = headline(scene);
  const activity = activityOf(scene.value);

  function go(i: number) {
    if (i === activeRef.current) return;
    activeRef.current = i;
    wake.current();
    setCast((c) => ({ now: i, last: c.now, there: c.there.includes(i) ? c.there : arrive(i, c.there) }));
  }
  function select(i: number) {
    pausedUntil.current = Date.now() + 12000;
    go(i);
  }

  // the next sport arrives every few seconds (a click on a pin pauses this for a while)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (Date.now() < pausedUntil.current || document.hidden || window.scrollY > window.innerHeight) return;
      turn.current = (turn.current + 1) % SCENES.length;
      go(turn.current);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, []);

  // the landscape follows the mouse and the scrolling, and on phones it slides to the active pin
  useEffect(() => {
    const hero = heroRef.current;
    const world = worldRef.current;
    const front = frontRef.current;
    const box = seaRef.current;
    if (!hero || !world || !front || !box) return;
    const layers = Array.from(world.querySelectorAll<HTMLElement>('[data-m]')).map((el) => ({
      el,
      m: Number(el.dataset.m), // follows the mouse
      s: Number(el.dataset.s ?? 0), // sinks while you scroll
    }));
    const sea = openSea(box);
    // a layer that stands still is left alone: every write would make the browser go through the whole scene again
    const written = new Map<HTMLElement, string>();
    const move3d = (el: HTMLElement, x: number, y: number) => {
      const to = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      if (written.get(el) === to) return;
      written.set(el, to);
      el.style.transform = to;
    };

    let unit = 1;
    let vw = 0;
    let high = 0;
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
    let seaAt = '';

    // on narrow screens the landscape is wider than the screen: it slides so the active pin stays in view
    const wantedPan = () => {
      const half = (2000 * unit - vw) / 2;
      if (2000 * unit <= vw || vw > 900) return 0;
      const now = SCENES[activeRef.current];
      const x = (now.look ?? now.pin.x) * unit;
      return Math.max(-half, Math.min(half, half + vw / 2 - x));
    };
    const draw = () => {
      move3d(world, pan, 0);
      move3d(front, pan - mx * 14, -my * 3);
      for (const l of layers) move3d(l.el, -mx * l.m, Math.min(scroll, 900) * l.s - my * l.m * 0.22);
      const x = left + pan - mx * 14;
      const key = `${x.toFixed(1)} ${unit} ${vw} ${high}`;
      if (key === seaAt) return;
      seaAt = key;
      sea.order({ view: { unit, left: x, width: vw, height: high, above: 46 } });
    };
    const measure = () => {
      vw = hero.clientWidth;
      unit = world.offsetWidth / 2000;
      left = (vw - world.offsetWidth) / 2;
      high = box.clientHeight;
    };

    const loop = (now: number) => {
      const dt = before ? Math.min(0.1, (now - before) / 1000) : 0.016;
      before = now;
      // the same speed on every display: go a share of the way that depends on the time passed
      const go = (from: number, to: number, speed: number, end: number) => (Math.abs(to - from) < end ? to : from + (to - from) * (1 - Math.exp(-dt * speed)));
      const [sy, wp] = [window.scrollY, wantedPan()];
      mx = go(mx, toX, 6, 0.004);
      my = go(my, toY, 6, 0.004);
      scroll = go(scroll, sy, 14, 0.4);
      pan = go(pan, wp, 3.2, 0.4);
      draw();
      const there = mx === toX && my === toY && scroll === sy && pan === wp;
      raf = visible && !there ? requestAnimationFrame(loop) : 0;
    };
    const start = () => {
      if (raf || !visible) return;
      before = 0;
      raf = requestAnimationFrame(loop);
    };
    wake.current = start;

    const size = new ResizeObserver(() => {
      measure();
      pan = wantedPan();
      draw();
    });
    size.observe(hero);
    const look = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sea.order({ play: visible });
      start();
    });
    look.observe(hero);

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      toX = (e.clientX / window.innerWidth) * 2 - 1;
      toY = (e.clientY / window.innerHeight) * 2 - 1;
      // the sea hangs from the bottom of the scene
      const top = hero.offsetTop + hero.offsetHeight - high - window.scrollY;
      sea.order({ point: { x: (e.clientX - left - pan) / unit, y: (e.clientY - top) / unit - 46, on: true } });
      start();
    };
    const leave = () => {
      toX = toY = 0;
      sea.order({ point: { x: 0, y: 0, on: false } });
      start();
    };
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', start, { passive: true });
    return () => {
      size.disconnect();
      look.disconnect();
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      window.removeEventListener('scroll', start);
      if (raf) cancelAnimationFrame(raf);
      sea.close();
    };
  }, []);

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
        aria-label={tr('Show {label}', { label: lower(a.label) })}
        onClick={() => select(i)}
      >
        {!s.art && <i className="hs-pulse" />}
        <span className="hs-pin-body">
          <svg viewBox="0 0 48 60" aria-hidden="true">
            <ellipse cx="24" cy="57.5" rx="11" ry="3.6" fill="#02101c" opacity=".34" />
            <path d="M24 58 C17 46 3 37 3 23.5 A21 21 0 1 1 45 23.5 C45 37 31 46 24 58 Z" fill="var(--c)" stroke="#fff" strokeWidth="3" />
            <circle cx="24" cy="23.5" r="14.5" fill="#fff" />
          </svg>
          <Glyph name={s.value} size={20} width={2.5} />
        </span>
        <span className="hs-card" aria-hidden="true">
          <b>{s.card.title}</b>
          <span>{s.card.meta}</span>
          <em>{tr('Example')}</em>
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
    <section ref={heroRef} className="lp-hero" data-stage="" style={css({ '--accent': activity.color })}>
      {/* ---------- the landscape ---------- */}
      <div className="hs-sky" aria-hidden="true">
        {[last, active].map(
          (i) => i >= 0 && <i key={SCENES[i].value} className="hs-tint" data-is={i === active ? 'in' : 'out'} style={css({ '--c': activityOf(SCENES[i].value).color })} />
        )}
        {/* hs-mid: these stand behind the words on phones */}
        <svg className="hs-stars" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMin slice">
          {[false, true].map((mid) => (
            <g key={String(mid)} className={mid ? 'hs-mid' : undefined}>
              {STARS.map((p, j) => (p.y > 80 && p.y < 385) === mid && <circle key={j} cx={p.x} cy={p.y} r={p.r} fill="#fff" opacity={p.o} />)}
            </g>
          ))}
        </svg>
        {TWINKLE.map(([x, y], i) => (
          <i key={x} className="hs-star" style={css({ left: `${x}%`, top: `${y}%`, '--d': `${(-i * 1.3).toFixed(1)}s` })} />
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
            <Layers box={[0, 0, 120, 50]}>
              {[[20, 14, 1], [58, 30, 0.8], [88, 10, 0.7]].map(([x, y, k], i) => (
                <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
                  <path className="hs-bird" style={{ animationDelay: `${-i * 0.37}s` }} d="M-16 -5Q-8 -9 0 0Q8 -9 16 -5Q8 -5 0 5Q-8 -5 -16 -5Z" fill="#0d2f45" />
                </g>
              ))}
            </Layers>
          </span>
        </div>
        <div className="hs-layer hs-rise" data-m="6" data-s="0.08" style={css({ '--r': 1 })} aria-hidden="true">
          <Art name="range" high={260} base={40} />
        </div>
        <div className="hs-layer hs-rise" data-m="10" data-s="0.045" style={css({ '--r': 2 })}>
          <Art name="peaks" high={530} base={40} />
          <span className="hs-flag" style={at(1337, 547)} aria-hidden="true">
            <Layers box={[0, 0, 40, 44]}>
              <path d="M4 43V3" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <path className="hs-flag-cloth" d="M5 4L34 13 5 22Z" fill="#ff6b6b" />
            </Layers>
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
            <div className="hs-bike">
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

      <div ref={seaRef} className="hs-water" aria-hidden="true" />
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
        <h1 className="lp-h1" aria-label={tr('Diving, hiking, camping, tennis, volleyball and many more sports')}>
          <span className="lp-h1-row" aria-hidden="true" style={css({ '--w': word.w, '--ing': word.ing ? 1.47 : 0.03 })}>
            {[last, active].map(
              (i) =>
                i >= 0 && (
                  <span key={SCENES[i].value} className="lp-stem" data-is={last < 0 ? 'first' : i === active ? 'in' : 'out'} style={{ color: skyColor(activityOf(SCENES[i].value).color) }}>
                    {headline(SCENES[i]).letters.map((ch, k) => (
                      <i key={k} style={css({ '--k': k })}>
                        {ch.replace(' ', '\u00a0')}
                      </i>
                    ))}
                  </span>
                )
            )}
            <span className="lp-ing" data-off={!word.ing}>
              ING
            </span>
          </span>
        </h1>

        <p className="lp-lede">
          {trx('One map for diving, hiking, camping, tennis, volleyball and {length} more sports. <1>Pick your favourites and see only those.</1>', [<span />], { length: ACTIVITIES.length - 5 })}
        </p>

        <div className="lp-cta-row">
          <Link href="/map" className="lp-btn lp-btn-primary">
            {tr('Open the map')}
          </Link>
          <Link href="/feed" className="lp-btn lp-btn-ghost">
            {tr('Watch the feed')}
          </Link>
        </div>

        <p key={scene.value} className="lp-blurb">
          <strong style={{ color: skyColor(activity.color) }}>{activity.label}.</strong> <span className="lp-blurb-text">{scene.blurb} </span>
          <Link href={`/map?activity=${scene.value}`} aria-label={tr('Show on the map: {label}', { label: lower(activity.label) })}>
            {tr('Show on the map')}
          </Link>
        </p>

        <a href="#worlds" className="lp-cue">
          <span>{tr('Scroll to dive')}</span>
          <i aria-hidden="true" />
        </a>
      </div>
      <div className="hs-below" aria-hidden="true" />
    </section>
  );
}
