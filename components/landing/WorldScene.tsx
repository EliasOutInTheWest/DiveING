import type { CSSProperties } from 'react';
import { Canoe, Fish, Flame } from '@/components/landing/Actors';

// One drawn place per sport (tools/art/worlds.mjs, water.mjs, outdoors.mjs, games.mjs) with a little life on top.
// Used by the worlds and by the phone. Positions are percent of the picture (1200 x 1000).

const at = (x: number, y: number, w: number, extra: Record<string, string> = {}) =>
  ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, ...extra }) as CSSProperties;

// what the narrow (closed) view and the phone should show: percent from the left
export const FOCUS: Record<string, number> = {
  diving: 62, snorkeling: 66, swimming: 55, rowing: 80, paddling: 52, surfing: 52, sailing: 62, fishing: 53,
  hiking: 63, camping: 55, biking: 66, climbing: 60, running: 62, riding: 39, skiing: 74, iceskating: 57,
  tennis: 79, volleyball: 56, basketball: 66, soccer: 59, baseball: 50, tabletennis: 43, golf: 70, skateboarding: 81,
};

export default function WorldScene({ act }: { act: string }) {
  return (
    <div className="ws" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/world-${act}.svg`} alt="" loading="lazy" decoding="async" draggable={false} width={1200} height={1000} />
      {act === 'diving' && (
        <>
          {[
            [70, 26, 9, 0],
            [80, 21, 7.5, 0.5],
            [78, 32, 7, 1.1],
            [89, 28, 6, 1.6],
            [40, 44, 7, 2.2],
            [33, 38, 5.6, 2.9],
          ].map(([x, y, w, d], i) => (
            <span key={i} className="ws-a ws-fish" style={at(x, y, w, { animationDelay: `${-d * 2}s` })}>
              <Fish {...(i > 3 ? { a: '#ff8c42', b: '#e06a24' } : {})} />
            </span>
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} className="ws-bubble" style={at(52 + (i % 3) * 1.6, 60, 1.1 + (i % 3) * 0.6, { animationDelay: `${-i * 1.1}s` })} />
          ))}
        </>
      )}
      {act === 'camping' && (
        <>
          <i className="ws-fireglow" style={at(72.2, 86, 26)} />
          <span className="ws-a" style={at(69.6, 79.6, 5.4)}>
            <Flame />
          </span>
        </>
      )}
      {act === 'tennis' && (
        <span className="ws-a ws-rally" style={at(47, 54, 22)}>
          <i>
            <b />
          </i>
        </span>
      )}
      {act === 'climbing' && (
        <svg className="ws-a ws-rope" viewBox="0 0 120 720" style={at(57, 17, 10)}>
          <path d="M58 0C56 90 62 140 48 212 44 290 70 330 72 404 74 520 60 600 66 712" fill="none" stroke="#ffd166" strokeWidth="7" strokeLinecap="round" />
        </svg>
      )}
      {act === 'paddling' && (
        <span className="ws-a ws-paddle" style={at(40, 74, 26)}>
          <Canoe />
        </span>
      )}
    </div>
  );
}
