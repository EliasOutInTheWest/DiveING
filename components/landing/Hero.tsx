'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import Glyph from '@/components/Glyph';
import Photo from '@/components/landing/Photo';
import { ACTIVITIES, activityOf } from '@/lib/activities';
import { PHOTOS } from '@/lib/photos-landing';

// Full-screen photo per activity. The first half of the word changes with it: DivING, HikING, CampING ...
// All words are the same length on the screen: short ones are set wider, long ones narrower (wdth).
const SCENES: { value: string; stem: string; wdth: number }[] = [
  { value: 'diving', stem: 'Div', wdth: 125 },
  { value: 'hiking', stem: 'Hik', wdth: 121.8 },
  { value: 'camping', stem: 'Camp', wdth: 86.5 },
  { value: 'biking', stem: 'Bik', wdth: 124.3 },
  { value: 'climbing', stem: 'Climb', wdth: 88 },
  { value: 'paddling', stem: 'Paddl', wdth: 89.3 },
];
const STAY_MS = 6000;

export default function Hero() {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]); // photos are loaded when their turn comes
  const [playing, setPlaying] = useState(true);
  const [q, setQ] = useState('');
  const scene = SCENES[active];
  const activity = activityOf(scene.value);
  const photo = PHOTOS[scene.value];

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
  }, []);

  // load the next photo early, so the change is smooth
  useEffect(() => {
    const t = window.setTimeout(() => setSeen((s) => [...new Set([...s, active, (active + 1) % SCENES.length])]), active === 0 ? 1200 : 0);
    return () => window.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight * 0.7) return;
      setActive((i) => (i + 1) % SCENES.length);
    }, STAY_MS);
    return () => window.clearInterval(t);
  }, [playing, active]);

  function choose(i: number) {
    setPlaying(false);
    setSeen((s) => [...new Set([...s, i])]);
    setActive(i);
  }

  function search(e: FormEvent) {
    e.preventDefault();
    const t = q.trim();
    router.push(t ? `/map?q=${encodeURIComponent(t)}` : '/map');
  }

  return (
    <section className="lp-hero" style={{ '--act': activity.color } as CSSProperties}>
      <div className="lp-hero-photos" aria-hidden="true">
        {SCENES.map((s, i) => (
          <div key={s.value} data-on={i === active} style={{ background: PHOTOS[s.value].tint }}>
            {seen.includes(i) && <Photo name={s.value} sizes="100vw" widths={[800, 1400, 2000, 2800]} eager={i === 0} alt="" />}
          </div>
        ))}
      </div>

      <div className="lp-hero-in">
        <h1 aria-label="DiveING: one map for diving, hiking, camping, biking, climbing and paddling">
          <span key={scene.value} aria-hidden="true" style={{ fontVariationSettings: `'wdth' ${scene.wdth}, 'wght' 880` }}>
            {scene.stem}ING
          </span>
        </h1>
        <p className="lp-hero-lead">Find your next adventure on one map. Dive spots, trails, campsites and crags, with photos and reviews from people who were there.</p>

        <form className="lp-find" role="search" onSubmit={search}>
          <Glyph name="search" size={22} width={2.3} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search spots and schools" aria-label="Search spots and schools" maxLength={60} />
          <button type="submit">Search</button>
        </form>
        <p className="lp-hero-all">
          or{' '}
          <Link href={`/map?activity=${scene.value}`}>show all {activity.label.toLowerCase()} spots</Link>
        </p>
      </div>

      <div className="lp-pick" role="group" aria-label="Choose an activity">
        {SCENES.map((s, i) => {
          const a = ACTIVITIES.find((x) => x.value === s.value)!;
          return (
            <button key={s.value} type="button" aria-pressed={i === active} onClick={() => choose(i)}>
              <Glyph name={a.value} size={24} />
              <span>{a.label}</span>
              {i === active && playing && <i key={active} aria-hidden="true" style={{ animationDuration: `${STAY_MS}ms` }} />}
            </button>
          );
        })}
      </div>

      <div className="lp-hero-foot">
        <a href={photo.page} target="_blank" rel="noreferrer">
          Photo: {photo.by}
        </a>
        <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Stop the slideshow' : 'Start the slideshow'}>
          <Glyph name={playing ? 'pause' : 'play'} size={16} width={2.6} />
        </button>
      </div>
    </section>
  );
}
