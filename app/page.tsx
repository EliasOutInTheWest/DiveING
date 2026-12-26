import Link from 'next/link';
import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import { ACTIVITIES } from '@/lib/activities';
import { PHOTOS } from '@/lib/photos-landing';
import { font } from '@/components/theme/font';
import '@/components/theme/theme.css';
import '@/components/landing/landing.css';
import Glyph from '@/components/Glyph';
import LandingNav from '@/components/landing/LandingNav';
import AppNav from '@/components/nav/AppNav';
import Logo from '@/components/nav/Logo';
import Hero from '@/components/landing/Hero';
import Photo from '@/components/landing/Photo';
import LiveMap from '@/components/landing/LiveMap';
import Conditions from '@/components/landing/Conditions';
import PhoneDemo from '@/components/landing/PhoneDemo';
import GearTools from '@/components/landing/GearTools';

export const metadata: Metadata = {
  title: 'DiveING – your adventure map',
  description:
    'One map for diving, hiking, camping, biking, climbing and paddling. Find spots, schools and guides, and share photos and videos with the community.',
};

// the numbers are refreshed every few minutes, not on every visit
export const revalidate = 300;

// Live numbers for the start page (the page still works if this fails)
async function getCounts() {
  const count = (q: PromiseLike<{ count: number | null; error: unknown }>) => Promise.resolve(q).then((r) => (r.error ? 0 : (r.count ?? 0)));
  try {
    const [schools, media, ...spots] = await Promise.all([
      count(supabase.from('schools').select('id', { count: 'exact', head: true })),
      count(supabase.from('media').select('id', { count: 'exact', head: true })),
      ...ACTIVITIES.map((a) => count(supabase.from('spots').select('id', { count: 'exact', head: true }).eq('activity', a.value))),
    ]);
    return { schools, media, by: Object.fromEntries(ACTIVITIES.map((a, i) => [a.value, spots[i]])) as Record<string, number>, spots: spots.reduce((x, y) => x + y, 0) };
  } catch {
    return { schools: 0, media: 0, by: {} as Record<string, number>, spots: 0 };
  }
}

const WORLDS: { value: string; text: string; size: string }[] = [
  { value: 'diving', text: 'Reefs, wrecks and walls, and the boat ride to get there', size: 'big' },
  { value: 'hiking', text: 'Summits, viewpoints and waterfalls', size: '' },
  { value: 'climbing', text: 'Crags and climbing gyms', size: 'tall' },
  { value: 'camping', text: 'Campsites and mountain huts', size: '' },
  { value: 'biking', text: 'Trails, bike parks and rentals', size: 'wide' },
  { value: 'paddling', text: 'Quiet bays for kayaks, canoes and boards', size: 'wide' },
];

const TOOLS: { icon: string; name: string; text: string }[] = [
  { icon: 'route', name: 'Boat routes', text: 'See which way the boat goes from the dive school to the spot, and how long it takes.' },
  { icon: 'star', name: 'Honest reviews', text: 'Ratings from people who went there, not from the operator.' },
  { icon: 'book', name: 'Your logbook', text: 'Every dive, hike and ride in one private place.' },
  { icon: 'offline', name: 'Works offline', text: 'No signal at the trailhead? Spots and your logbook stay on your phone.' },
];

export default async function Landing() {
  const counts = await getCounts();
  const n = (v: number) => v.toLocaleString('en-US');

  return (
    <div className={`lp ${font.variable}`}>
      <LandingNav />
      <AppNav />

      <main>
        <Hero />

        {/* ---------- the real map ---------- */}
        <section id="map" className="lp-sec">
          <div className="lp-wrap">
            <div className="lp-head">
              <h2 className="lp-h2">This is the map. Go on, move it.</h2>
              <p className="lp-lead">
                {counts.spots > 0
                  ? `${n(counts.spots)} spots and ${n(counts.schools)} schools, shops and guides, with more added every week by people who know the place.`
                  : 'Real spots, schools, shops and guides, added by people who know the place.'}
              </p>
            </div>
            <LiveMap />
            <div className="lp-center">
              <Link href="/map" className="lp-btn lp-btn-main">
                Open the full map
              </Link>
            </div>
          </div>
        </section>

        {/* ---------- six activities ---------- */}
        <section id="worlds" className="lp-sec lp-tight">
          <div className="lp-wrap">
            <h2 className="lp-h2">Pick your kind of weekend</h2>
            <div className="lp-worlds">
              {WORLDS.map((w) => {
                const a = ACTIVITIES.find((x) => x.value === w.value)!;
                const c = counts.by[w.value] ?? 0;
                return (
                  <Link key={w.value} href={`/map?activity=${w.value}`} className={`lp-world ${w.size ? `lp-world-${w.size}` : ''}`} style={{ background: PHOTOS[w.value].tint }}>
                    <Photo name={w.value} sizes="(max-width: 760px) 100vw, 50vw" widths={[500, 900, 1400]} alt="" />
                    <span className="lp-world-text">
                      <b>{a.label}</b>
                      <span>{w.text}</span>
                    </span>
                    {c > 0 && (
                      <span className="lp-world-count">
                        {n(c)} {c === 1 ? 'spot' : 'spots'}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------- conditions ---------- */}
        <section id="conditions" className="lp-sec lp-dark">
          <div className="lp-wrap lp-split">
            <div>
              <h2 className="lp-h2">Know before you go</h2>
              <p className="lp-lead">Every spot shows its weather, tide, waves and current for the next days. You see when the water is calm, and when to stay on the beach.</p>
              <ul className="lp-tools">
                {TOOLS.map((t) => (
                  <li key={t.name}>
                    <Glyph name={t.icon} size={26} />
                    <div>
                      <b>{t.name}</b>
                      <p>{t.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <Conditions />
          </div>
        </section>

        {/* ---------- feed ---------- */}
        <section id="feed" className="lp-sec">
          <div className="lp-wrap lp-headrow">
            <div>
              <h2 className="lp-h2">See it through their eyes</h2>
              <p className="lp-lead">Photos and short videos from the community. Tap one and it takes you to the spot on the map.</p>
            </div>
            <Link href="/feed" className="lp-btn lp-btn-line">
              Open the feed
            </Link>
          </div>
          <PhoneDemo />
        </section>

        {/* ---------- gear ---------- */}
        <section id="gear" className="lp-sec lp-mist">
          <div className="lp-wrap">
            <h2 className="lp-h2">Pack for the dive</h2>
            <p className="lp-lead">Tick off your gear and get a first idea of how much lead you need.</p>
            <GearTools />
          </div>
        </section>

        {/* ---------- businesses ---------- */}
        <section id="schools" className="lp-biz" style={{ background: PHOTOS.diving.tint }}>
          <Photo name="paddling" sizes="100vw" alt="" />
          <div className="lp-wrap">
            <h2 className="lp-h2">Run a dive school or an outdoor shop?</h2>
            <p className="lp-lead">People already use this map to plan their trip. Put your business on it, build your own page and let your guests leave reviews.</p>
            <div className="lp-row">
              <Link href="/map" className="lp-btn lp-btn-main">
                Add your business
              </Link>
              <Link href="/people" className="lp-btn lp-btn-line">
                Find people
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <div className="lp-foot-top">
            <Logo size={38} />
            <nav aria-label="Footer">
              <Link href="/map">Map</Link>
              <Link href="/feed">Feed</Link>
              <Link href="/people">People</Link>
              <Link href="/logbook">Logbook</Link>
              <Link href="/settings">Settings</Link>
            </nav>
          </div>
          <p>
            Diving and other outdoor activities carry risk. DiveING helps you plan, it does not replace training, local knowledge or the weather forecast. Spots on the map can be wrong or out of date, so check before you go.
          </p>
          <p>
            Map data © OpenStreetMap contributors. Base map by OpenFreeMap and OpenMapTiles. Depth data from GEBCO, CHS NONNA and EMODnet. Photos on this page from Unsplash:{' '}
            {Object.values(PHOTOS).map((p, i) => (
              <span key={p.page}>
                {i > 0 && ', '}
                <a href={p.page} target="_blank" rel="noreferrer">
                  {p.by}
                </a>
              </span>
            ))}
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
