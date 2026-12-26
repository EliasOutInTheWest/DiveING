import type { CSSProperties } from 'react';
import { Biker, Climber, Diver, Fish, Hiker, Kayak } from '@/components/landing/Actors';

// One illustrated place per activity: a painted background with something moving in it.
// Used by the six worlds and by the phone. Positions are percent of the picture (1200 x 1000).

const at = (x: number, y: number, w: number, extra: Record<string, string> = {}) =>
  ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, ...extra }) as CSSProperties;

// what the narrow (closed) view and the phone should show: percent from the left
export const FOCUS: Record<string, number> = { diving: 68, hiking: 45, camping: 58, biking: 72, climbing: 49, paddling: 58 };

export default function WorldScene({ act }: { act: string }) {
  return (
    <div className="ws" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/world-${act}.webp`} alt="" loading="lazy" decoding="async" draggable={false} width={1200} height={1000} />
      {act === 'diving' && (
        <>
          <i className="ws-ray" style={at(58, -8, 12)} />
          <i className="ws-ray ws-ray-2" style={at(78, -8, 9)} />
          <span className="ws-a ws-swim" style={at(60, 24, 30)}>
            <Diver />
          </span>
          {[
            [74, 47, 7, 0],
            [81, 51, 6, 0.5],
            [70, 53, 5.4, 1.1],
            [86, 45, 5, 1.6],
            [44, 66, 6, 2.2],
          ].map(([x, y, w, d], i) => (
            <span key={i} className="ws-a ws-fish" style={at(x, y, w, { animationDelay: `${-d * 2}s` })}>
              <Fish {...(i > 2 ? { a: '#c9f0ff', b: '#4f9fd6' } : {})} />
            </span>
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} className="ws-bubble" style={at(83 + (i % 3) * 1.6, 25, 0.9 + (i % 3) * 0.5, { animationDelay: `${-i * 1.1}s` })} />
          ))}
        </>
      )}
      {act === 'hiking' && (
        <span className="ws-a ws-walk" style={at(74, 75.2, 8.4)}>
          <Hiker />
        </span>
      )}
      {act === 'camping' && (
        <>
          <i className="ws-fireglow" style={at(72.25, 84, 60)} />
          <span className="ws-a hs-firebox" style={at(70.4, 78.4, 3.8)}>
            <svg viewBox="0 0 40 50">
              <path className="hs-flame" d="M20 48 C6 46 3 34 10 25 C14 19 14 12 18 3 C24 12 36 20 35 34 C34 44 28 48 20 48 Z" fill="#ff8a1f" />
              <path className="hs-flame hs-flame-2" d="M20 48 C12 46 11 38 16 32 C18 28 19 24 20 19 C25 26 30 32 28 40 C27 45 24 48 20 48 Z" fill="#ffe27a" />
            </svg>
          </span>
          <i className="ws-star" style={at(22, 14, 0.7)} />
          <i className="ws-star" style={at(47, 24, 0.55, { animationDelay: '-1.4s' })} />
          <i className="ws-star" style={at(69, 9, 0.8, { animationDelay: '-2.6s' })} />
          <i className="ws-star" style={at(83, 27, 0.5, { animationDelay: '-0.7s' })} />
        </>
      )}
      {act === 'biking' && (
        <span className="ws-ride">
          <Biker />
        </span>
      )}
      {act === 'climbing' && (
        <>
          <svg className="ws-rope" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M49.4 13 C49.8 24 50.6 33 51 42" fill="none" stroke="#ffd166" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="ws-a ws-climb" style={at(46.4, 35, 9.4)}>
            <Climber />
          </span>
        </>
      )}
      {act === 'paddling' && (
        <span className="ws-a ws-paddle" style={at(44, 65, 30)}>
          <i className="ws-wake" />
          <Kayak />
        </span>
      )}
    </div>
  );
}
