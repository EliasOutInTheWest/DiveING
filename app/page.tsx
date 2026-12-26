import Link from 'next/link';
import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import { font } from '@/components/theme/font';
import { chartBands, chartRoutes, soundings } from '@/lib/chart';
import '@/components/landing/landing.css';
import Glyph from '@/components/Glyph';
import LandingNav from '@/components/landing/LandingNav';
import AppNav from '@/components/nav/AppNav';
import Logo from '@/components/nav/Logo';
import Hero from '@/components/landing/Hero';
import MapDemo from '@/components/landing/MapDemo';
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
  try {
    const [spots, schools, media] = await Promise.all([
      supabase.from('spots').select('id', { count: 'exact', head: true }),
      supabase.from('schools').select('id', { count: 'exact', head: true }),
      supabase.from('media').select('id', { count: 'exact', head: true }),
    ]);
    if (spots.error || schools.error) return null;
    return { spots: spots.count ?? 0, schools: schools.count ?? 0, media: media.count ?? 0 };
  } catch {
    return null;
  }
}

// The legend of the map: symbol, name, what it tells you
const LEGEND: { icon: string; look: 'pin' | 'sign' | 'route' | 'layer'; color?: string; name: string; text: string }[] = [
  { icon: 'diving', look: 'pin', color: '#0a6fa8', name: 'Spots', text: 'A round pin, coloured by activity. Open it for photos, reviews, weather and tides.' },
  { icon: 'school', look: 'sign', name: 'Schools, shops and guides', text: 'A square sign. Open it for courses, prices, contact and the team.' },
  { icon: '', look: 'route', name: 'Boat routes', text: 'The way from a dive school to a spot, with the travel time.' },
  { icon: 'contour', look: 'layer', name: 'Depth lines and depth map', text: 'The shape of the sea floor. A rough guide, never for navigation.' },
  { icon: 'wind', look: 'layer', name: 'Wind, rain and current', text: 'Live radar, and a forecast for the next 24 hours.' },
  { icon: 'mountain', look: 'layer', name: '3D terrain', text: 'Tilt the map and see the mountains stand up.' },
];

const chart = { bands: chartBands(), routes: chartRoutes, depths: soundings() };

export default async function Landing() {
  const counts = await getCounts();
  const n = (v: number) => v.toLocaleString('en-US');

  return (
    <div className={`lp ${font.variable}`}>
      <LandingNav />
      <AppNav />

      <main>
        <Hero />

        <section id="map" className="lp-sec">
          <div className="lp-wrap">
            <MapDemo {...chart} />
          </div>
        </section>

        <section id="feed" className="lp-sec lp-sand">
          <div className="lp-wrap lp-split">
            <div>
              <h2 className="lp-h2">See it before you go</h2>
              <p className="lp-lead">
                The feed is made of photos and short videos from people who were there. Posts from your favourite activities come first, and one tap takes you to the spot on the map.
              </p>
              <Link href="/feed" className="lp-btn lp-btn-ink">
                Open the feed
              </Link>
            </div>
          </div>
          <PhoneDemo />
        </section>

        <section id="legend" className="lp-sec">
          <div className="lp-wrap lp-legend">
            <div>
              <h2 className="lp-h2">How to read the map</h2>
              {counts && counts.spots > 0 && (
                <p className="lp-lead">
                  Right now it holds {n(counts.spots)} spots, {n(counts.schools)} schools, shops and guides, and {n(counts.media)} photos and videos.
                </p>
              )}
              <Link href="/map" className="lp-btn lp-btn-main">
                Open the map
              </Link>
            </div>
            <dl>
              {LEGEND.map((l) => (
                <div key={l.name}>
                  <dt>
                    <span className={`lp-sym lp-sym-${l.look}`} style={l.color ? { background: l.color } : undefined} aria-hidden="true">
                      {l.look === 'route' ? <i /> : <Glyph name={l.icon} size={22} />}
                    </span>
                    {l.name}
                  </dt>
                  <dd>{l.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="gear" className="lp-sec lp-shallow">
          <div className="lp-wrap">
            <h2 className="lp-h2">Pack for the dive</h2>
            <p className="lp-lead">Tick off your gear and get a first idea of how much lead you need.</p>
            <GearTools />
          </div>
        </section>

        <section id="schools" className="lp-sec lp-deep">
          <svg className="lp-deep-lines" viewBox="-10 -10 20 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {chart.bands.map((b) => (
              <path key={b.level} d={b.d} />
            ))}
          </svg>
          <div className="lp-wrap">
            <h2 className="lp-h2">Run a dive school or an outdoor shop?</h2>
            <p className="lp-lead">People already look at this map to plan their trip. Put your business on it, build your own page, and let your guests leave reviews.</p>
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
          <Logo size={40} />
          <nav aria-label="Footer">
            <Link href="/map">Map</Link>
            <Link href="/feed">Feed</Link>
            <Link href="/people">People</Link>
            <Link href="/logbook">Logbook</Link>
            <Link href="/settings">Settings</Link>
          </nav>
          <p>
            Diving and other outdoor activities carry risk. DiveING helps you plan, it does not replace training, local knowledge or the weather forecast. Spots on the map can be wrong or out of date, so check before you go.
          </p>
          <p>Map data © OpenStreetMap contributors. Base map by OpenFreeMap and OpenMapTiles. Depth data from GEBCO, CHS NONNA and EMODnet.</p>
        </div>
      </footer>
    </div>
  );
}
