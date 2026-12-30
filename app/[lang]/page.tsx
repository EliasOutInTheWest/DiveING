import Link from 'next/link';
import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import { ACTIVITIES } from '@/lib/activities';
import '@/components/landing/landing.css';
import '@/components/landing/hero.css';
import LandingNav from '@/components/landing/LandingNav';
import Hero from '@/components/landing/Hero';
import Worlds from '@/components/landing/Worlds';
import MapDemo from '@/components/landing/MapDemo';
import PhoneDemo from '@/components/landing/PhoneDemo';
import Heart from '@/components/Heart';
import ShopScene from '@/components/landing/ShopScene';
import Glyph from '@/components/Glyph';
import { Sport } from '@/components/landing/Sports';
import CountUp from '@/components/landing/CountUp';
import Reveal from '@/components/landing/Reveal';
import Motion from '@/components/landing/Motion';
import ScrollFx from '@/components/landing/ScrollFx';
import DepthGauge from '@/components/landing/DepthGauge';
import GearTools from '@/components/landing/GearTools';
import { later, tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';
import { LANGS } from '@/lib/i18n/config';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await serverLang();
  return {
    // tells search engines about the other languages
    alternates: { canonical: lang === 'en' ? '/' : `/${lang}`, languages: { 'x-default': '/', ...Object.fromEntries(LANGS.map((l) => [l.locale ?? l.code, `/${l.code}`])) } },
    title: tr('DiveING – your adventure map'),
    description: tr('One map for {n} sports: diving, hiking, camping, climbing, tennis, volleyball and more. Find spots, courts, schools and guides, and share photos and videos with the community.', { n: ACTIVITIES.length }),
  };
}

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

const FEED_POINTS = [
  later('Swipe through photos and videos, one after the other.'),
  later('Posts that match your favourite activities come first.'),
  later('Tap the pin to see the spot on the map, tap the heart to keep it.'),
];

async function Marquee() {
  await serverLang();
  const half = (
    <div className="lp-marquee-half">
      {ACTIVITIES.map((a) => (
        <span key={a.value} className="lp-marquee-item" style={{ ['--c' as string]: a.color }}>
          <b>
            <Glyph name={a.value} size={26} />
          </b>
          {a.label}
          <em>{a.spots}</em>
        </span>
      ))}
    </div>
  );
  return (
    <div className="lp-marquee" data-stage="" aria-hidden="true">
      <div className="lp-marquee-track">
        {half}
        {half}
        {half}
        {half}
      </div>
    </div>
  );
}

export default async function Landing() {
  const counts = await getCounts();
  await serverLang();

  return (
    <div className="lp-page">
      {/* the page stays readable when scripts are blocked */}
      <noscript>
        <style>{`.lp-reveal{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <Motion />
      <ScrollFx />
      <DepthGauge />
      <LandingNav />

      <main>
        <Hero />
        <Marquee />

        {/* ---------- the worlds: every sport ---------- */}
        <section id="worlds" className="lp-section lp-dark">
          <div className="lp-wrap">
            <Reveal className="lp-section-head">
              <h2 className="lp-display lp-h2">{tr('Pick your world.')}</h2>
              <p className="lp-lead">
                {tr('From a kelp forest to a tennis court. Open one to see what you can find in it.')}
              </p>
            </Reveal>
            <Reveal delay={150}>
              <Worlds />
            </Reveal>
          </div>
        </section>

        {/* ---------- map ---------- */}
        <section id="map" className="lp-section lp-light">
          <div className="lp-wrap">
            <Reveal>
              <MapDemo />
            </Reveal>
          </div>
        </section>

        {/* ---------- gear tools ---------- */}
        <section id="gear" className="lp-section lp-dark">
          <div className="lp-wrap">
            <Reveal className="lp-section-head">
              <h2 className="lp-display lp-h2">{tr('Pack right.')}</h2>
              <p className="lp-lead">{tr('Choose your sport and tick off what is in the bag. Divers get a quick weight guide too.')}</p>
            </Reveal>
            <GearTools />
          </div>
        </section>

        {/* ---------- feed ---------- */}
        <section id="feed" className="lp-section lp-night">
          <div className="lp-wrap lp-feed">
            <Reveal>
              <h2 className="lp-display lp-h2">{tr('See it before you go.')}</h2>
              <p className="lp-lead">
                {tr('A feed made of real photos and short videos from the people who were there, filtered to the adventures you picked.')}
              </p>
              <ul className="lp-feed-list">
                {FEED_POINTS.map((t) => (
                  <li key={t}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.6 4.6L19 7.5" />
                      </svg>
                    </span>
                    {tr(t)}
                  </li>
                ))}
              </ul>
              <Link href="/feed" className="lp-btn lp-btn-light">
                {tr('Open the feed')}
              </Link>
            </Reveal>
            <Reveal delay={200}>
              <PhoneDemo />
            </Reveal>
          </div>
        </section>

        {/* ---------- what else is inside ---------- */}
        <section className="lp-section lp-light">
          <div className="lp-wrap">
            <Reveal className="lp-section-head">
              <h2 className="lp-display lp-h2">{tr('Everything for the trip.')}</h2>
              <p className="lp-lead">{tr('The small things that make planning easier.')}</p>
            </Reveal>
            <div className="lp-facts">
              <Reveal delay={0}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-route" aria-hidden="true">
                    <svg viewBox="0 0 240 132">
                      <path d="M44 92 C 90 118, 122 26, 194 44" fill="none" stroke="#04293f" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
                      <path className="lp-ico-line" d="M44 92 C 90 118, 122 26, 194 44" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                      <circle cx="44" cy="92" r="8" fill="#f97316" stroke="#fff" strokeWidth="3" />
                      <circle cx="194" cy="44" r="8" fill="#0ea5e9" stroke="#fff" strokeWidth="3" />
                      <circle className="lp-ico-boat" r="5.5" fill="#fff" stroke="#0b3a56" strokeWidth="2.4" />
                    </svg>
                    <b className="lp-ico-badge">{tr('25 min')}</b>
                  </div>
                  <h3 className="lp-display">{tr('Boat routes')}</h3>
                  <p>{tr('See how long the boat ride from a dive school to a spot takes, and which way it goes.')}</p>
                </article>
              </Reveal>
              <Reveal delay={120}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-depth" aria-hidden="true">
                    <svg viewBox="0 0 240 132" preserveAspectRatio="xMidYMid slice">
                      {[
                        ['#4fc3d6', 0],
                        ['#2b9fc0', 1],
                        ['#1a7eaa', 2],
                        ['#105f8f', 3],
                        ['#0b4674', 4],
                        ['#08335a', 5],
                      ].map(([c, i]) => (
                        <path
                          key={i}
                          className="lp-ico-ring"
                          style={{ ['--i' as string]: i }}
                          d="M22 70 C8 22 62 -6 118 6 C176 -8 236 22 222 74 C230 118 168 140 118 128 C66 140 14 116 22 70 Z"
                          fill={c as string}
                          stroke="#d9fbff"
                          strokeOpacity="0.4"
                          strokeWidth="1.2"
                          vectorEffect="non-scaling-stroke"
                          transform={`translate(${120 + Number(i) * 3} ${66 + Number(i) * 2}) scale(${1.25 - Number(i) * 0.2}) translate(-120 -66)`}
                        />
                      ))}
                    </svg>
                    <b className="lp-ico-badge">32 m</b>
                  </div>
                  <h3 className="lp-display">{tr('Depth map and 3D')}</h3>
                  <p>{tr('Switch on the depth view, or tilt the map to see the shape of the sea floor and the mountains.')}</p>
                </article>
              </Reveal>
              <Reveal delay={240}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-tide" aria-hidden="true">
                    <svg viewBox="0 0 240 132" preserveAspectRatio="xMidYMid slice">
                      <g className="lp-ico-swell">
                        <path d="M-120 74q30 -34 60 0t60 0t60 0t60 0t60 0t60 0t60 0V150H-120Z" fill="#38a3c4" />
                        <path d="M-120 92q30 -26 60 0t60 0t60 0t60 0t60 0t60 0t60 0V150H-120Z" fill="#1a7eaa" />
                      </g>
                      <path d="M34 22v88M27 22h14M29 44h10M29 66h10M29 88h10" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
                      <g className="lp-ico-mark">
                        <path d="M46 60l12 -7v14Z" fill="#f97316" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
                      </g>
                      {[62, 94, 126].map((x, i) => (
                        <path key={x} className="lp-ico-flow" style={{ ['--i' as string]: i }} d={`M${x} 98h18m-7 -7l7 7 -7 7`} fill="none" stroke="#d9fbff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                      ))}
                    </svg>
                    <b className="lp-ico-badge">{tr('High 16:04')}</b>
                  </div>
                  <h3 className="lp-display">{tr('Tide and current')}</h3>
                  <p>{tr('For every water sport: high and low water, and the hours when the current is calm.')}</p>
                </article>
              </Reveal>
              <Reveal delay={0}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-court" aria-hidden="true">
                    <Sport value="tennis" />
                    <b className="lp-ico-badge">{tr('Lights on')}</b>
                  </div>
                  <h3 className="lp-display">{tr('Courts and fields')}</h3>
                  <p>{tr('Tennis, volleyball, basketball and more near you, with the surface and if there are lights.')}</p>
                </article>
              </Reveal>
              <Reveal delay={120}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-stars" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <svg key={i} className="lp-star" style={{ ['--i' as string]: i }} viewBox="0 0 24 24" width="34" height="34">
                        <path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9L12 2.6Z" fill="#f59e0b" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
                      </svg>
                    ))}
                  </div>
                  <h3 className="lp-display">{tr('Honest reviews')}</h3>
                  <p>{tr('Read what other people experienced, and add your own rating after you go.')}</p>
                </article>
              </Reveal>
              <Reveal delay={240}>
                <article className="lp-fact" data-stage="">
                  <div className="lp-ico lp-ico-like" aria-hidden="true">
                    {['A', 'M', 'L'].map((c, i) => (
                      <span key={c} className="lp-face" style={{ ['--i' as string]: i }}>
                        {c}
                      </span>
                    ))}
                    <span className="lp-ico-heart">
                      <Heart size={34} />
                    </span>
                  </div>
                  <h3 className="lp-display">{tr('Favourites and people')}</h3>
                  <p>{tr('Keep the spots you like, follow other adventurers and see their posts on their profile.')}</p>
                </article>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ---------- live numbers ---------- */}
        {counts && (counts.spots > 0 || counts.schools > 0) && (
          <section className="lp-section lp-dark" aria-label={tr('DiveING in numbers')}>
            <div className="lp-wrap">
              <div className="lp-stats">
                <Reveal delay={0}>
                  <span className="lp-stat-num">
                    <CountUp value={counts.spots} />
                  </span>
                  <span className="lp-stat-label">{tr('spots on the map')}</span>
                </Reveal>
                <Reveal delay={150}>
                  <span className="lp-stat-num">
                    <CountUp value={counts.schools} />
                  </span>
                  <span className="lp-stat-label">{tr('schools, shops and guides')}</span>
                </Reveal>
                <Reveal delay={300}>
                  <span className="lp-stat-num">
                    <CountUp value={counts.media} />
                  </span>
                  <span className="lp-stat-label">{tr('photos and videos')}</span>
                </Reveal>
              </div>
            </div>
          </section>
        )}

        {/* ---------- for businesses ---------- */}
        <section id="schools" className="lp-section lp-cta">
          <ShopScene />
          <div className="lp-wrap">
            <Reveal className="lp-cta-box">
              <h2 className="lp-display lp-h2">{tr('Run a school, a club or a shop?')}</h2>
              <p className="lp-lead">
                {tr('Dive school, tennis club, surf rental or climbing gym: get found by people who are already looking at the map. Keep your details up to date and let your guests leave reviews.')}
              </p>
              <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <Link href="/map" className="lp-btn lp-btn-light">
                  {tr('Add your business')}
                </Link>
                <Link href="/people" className="lp-btn lp-btn-ghost">
                  {tr('Find people')}
                </Link>
              </div>
              <p className="lp-safety">
                {tr('Diving and other outdoor activities carry risk. DiveING helps you plan, it does not replace training, local knowledge or the weather forecast. Spots on the map can be wrong or out of date, so check before you go.')}
              </p>
            </Reveal>
          </div>
        </section>
      </main>

      {/* ---------- footer ---------- */}
      <footer className="lp-footer">
        <div className="lp-wrap">
          <ul className="lp-footer-links">
            <li>
              <Link href="/map">{tr('Map')}</Link>
            </li>
            <li>
              <Link href="/feed">{tr('Feed')}</Link>
            </li>
            <li>
              <Link href="/people">{tr('People')}</Link>
            </li>
            <li>
              <Link href="/settings">{tr('Settings')}</Link>
            </li>
          </ul>
          <small>
            {tr('Map data © OpenStreetMap contributors. Base map by OpenFreeMap and OpenMapTiles. Depth data from GEBCO.')}
          </small>
          <span className="lp-wordmark lp-display" aria-hidden="true">
            DiveING
          </span>
        </div>
      </footer>
    </div>
  );
}
