import type { CSSProperties, ReactNode } from 'react';
import { activityOf } from '@/lib/activities';
import '@/components/landing/sports.css';
import { DiveBoat, Fish, Flame, Kayak } from '@/components/landing/Actors';
import Layers from '@/components/landing/Layers';

// The little scenes that pop up in the opening landscape, one per sport, also shown next to the packing list. Flat shapes like all other drawings,
// and no people: the rackets, boards and balls play by themselves.
// 0/0 is the point where a scene stands on the ground, y goes down. 200 x 130 units, see .hs-prop in hero.css.
// Moving parts have the class "sc-…", the movement itself is in sports.css. Layers.tsx makes a layer of each of them.

const FOAM = '#e8f4f1';
const DARK = '#22424f';

// a playing field seen from the side: the rim, the edge towards us and the field on it
function Field({ rim, edge, fill, children }: { rim: string; edge: string; fill?: string; children?: ReactNode }) {
  return (
    <>
      <path d="M-94 17H94V24Q94 26 92 26H-92Q-94 26-94 24Z" fill={edge} />
      <path d="M-94 18L-76-10H76L94 18Z" fill={rim} />
      {fill && <path d="M-80 13.5L-66-6.5H66L80 13.5Z" fill={fill} />}
      {children}
    </>
  );
}

// a net across the field, h high
function Net({ h, tape = '#fff' }: { h: number; tape?: string }) {
  const back = -8 - h * 0.84;
  const front = 16 - h;
  const top = (t: number) => front + (back - front) * t;
  return (
    <g strokeLinecap="round">
      <path d={`M12-8V${back}`} stroke={DARK} strokeWidth="2.8" />
      <path d={`M-10 ${front}L12 ${back}V${back + h * 0.62}L-10 ${front + h * 0.72}Z`} fill={FOAM} opacity=".28" />
      <path
        d={[0.2, 0.4, 0.6, 0.8].map((t) => `M${-10 + 22 * t} ${top(t)}v${h * (0.72 - 0.1 * t)}`).join('') + [0.24, 0.48].map((k) => `M-10 ${front + h * k}L12 ${back + h * k * 0.86}`).join('')}
        stroke={FOAM}
        strokeWidth=".9"
        opacity=".75"
        fill="none"
      />
      <path d={`M-10 ${front}L12 ${back}`} stroke={tape} strokeWidth="3" />
      <path d={`M-10 16V${front}`} stroke={DARK} strokeWidth="3.2" />
    </g>
  );
}

const Racket = ({ c }: { c: string }) => (
  <g fill="none" strokeLinecap="round">
    <path d="M0 0V-13" stroke="#1b2f3b" strokeWidth="4" />
    <path d="M0-12L-5-22M0-12L5-22" stroke={c} strokeWidth="2.6" />
    <ellipse cx="0" cy="-33" rx="10" ry="13" fill={FOAM} fillOpacity=".3" stroke={c} strokeWidth="3.6" />
    <path d="M-4.5-43V-23M0-45V-21M4.5-43V-23M-8-38H8M-9-33H9M-8-28H8" stroke="#fff" strokeWidth=".9" opacity=".8" />
  </g>
);
const Bat = ({ c }: { c: string }) => (
  <g>
    <rect x="-2" y="-8" width="4" height="11" rx="1.8" fill="#d9a566" />
    <circle cx="0" cy="-15" r="9" fill={c} />
    <path d="M-6-8.5h12" stroke="#fff" strokeWidth="1.6" />
  </g>
);

// something that flies from the left to the right and back. w: how far, h: how high, t: seconds one way
function Rally({ w, h, t, y = -18, children }: { w: number; h: number; t: number; y?: number; children: ReactNode }) {
  return (
    <g className="sc-x" style={{ '--w': w, '--t': `${t}s` } as CSSProperties}>
      <g className="sc-y" style={{ '--h': -h, '--t': `${t}s` } as CSSProperties}>
        <g transform={`translate(0 ${y})`}>{children}</g>
      </g>
    </g>
  );
}
// the two that hit it
function Hitters({ x, y = 4, t, left, right }: { x: number; y?: number; t: number; left: ReactNode; right: ReactNode }) {
  return (
    <>
      <g transform={`translate(${-x} ${y})`}>
        <g className="sc-hit" style={{ '--t': `${t * 2}s` } as CSSProperties}>{left}</g>
      </g>
      <g transform={`translate(${x} ${y}) scale(-1 1)`}>
        <g className="sc-hit" style={{ '--t': `${t * 2}s`, animationDelay: `${-t}s` } as CSSProperties}>{right}</g>
      </g>
    </>
  );
}

const wheel = (x: number) => (
  <g transform={`translate(${x} -15)`}>
    <circle r="14" fill="none" stroke="#1f0838" strokeWidth="3.4" />
    <path d="M-12 0H12M-6-10.4L6 10.4M6-10.4L-6 10.4" stroke="#d9c4f0" strokeWidth=".9" />
    <circle r="2" fill="#f5d0fe" />
  </g>
);

const ART: Record<string, ReactNode> = {
  // hiking, camping and climbing are part of the landscape itself, these three are for the packing list
  hiking: (
    <>
      <path d="M-12 12V-84" stroke="#7a4d2b" strokeWidth="9" strokeLinecap="round" />
      <path d="M-46-80H16L30-69 16-58H-46Z" fill="#f0c987" />
      <path d="M-46-63H22L16-58H-46Z" fill="#d3a35f" />
      <path d="M22-48H-38L-52-37-38-26H22Z" fill="#e2b26d" />
      <path d="M22-31H-44L-38-26H22Z" fill="#c08d4b" />
      <path d="M-30-64L-19-75-15-71-8-77 4-64Z" fill="#7a4d2b" />
      <g className="sc-breath">
        <rect x="24" y="-46" width="40" height="56" rx="12" fill="#e5682c" />
        <rect x="24" y="-46" width="17" height="56" rx="8" fill="#f58a4b" />
        <rect x="29" y="-18" width="30" height="22" rx="6" fill="#c14d18" />
        <rect x="29" y="-18" width="30" height="7" rx="3.5" fill="#ffd166" />
        <rect x="20" y="-57" width="48" height="14" rx="7" fill="#2563a8" />
        <rect x="20" y="-57" width="48" height="6" rx="3" fill="#4b8fd6" />
      </g>
      {[-66, -44].map((x) => (
        <g key={x} transform={`translate(${x} 12)`}>
          <path d="M-10-24H4V-12Q12-10 14-2H-10Z" fill={x < -50 ? '#8a5a2f' : '#a86f3a'} />
          <path d="M-11-3H15V1H-11Z" fill="#3b2416" />
          <path d="M-4-19H4M-3-14H5" stroke="#ffd166" strokeWidth="1.8" />
        </g>
      ))}
    </>
  ),
  camping: (
    <>
      <ellipse cx="0" cy="10" rx="92" ry="8" fill="#ff9f1c" opacity=".22" />
      <path d="M-72 8L-26-54 30-48 48 8Z" fill="#d9720f" />
      <path d="M-26-54L30-48 48 8H8Z" fill="#b4540b" />
      <path d="M-72 8L-26-54 8 8Z" fill="#ff9f1c" />
      <path d="M-49 8L-26-40-9 8Z" fill="#ffe08a" />
      <path d="M-49 8L-26-40-34 8Z" fill="#c65f0c" />
      <path d="M-72 8l-12 4M48 8l12 4" stroke="#e8f4f1" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(78 10)">
        <path d="M-13 0L13-5M-13-5L13 0" stroke="#6b4427" strokeWidth="5" strokeLinecap="round" />
        <svg x="-10" y="-30" width="20" height="25" viewBox="0 0 40 50" overflow="visible">
          <Flame />
        </svg>
      </g>
      {[[-80, -78], [-56, -92], [56, -84], [84, -64], [14, -88]].map(([x, y], i) => (
        <circle key={x} className="sc-star" cx={x} cy={y} r="1.8" fill="#fff" style={{ animationDelay: `${-i * 0.7}s` }} />
      ))}
    </>
  ),
  climbing: (
    <>
      <path d="M-62 14L-50-40-34-52-30-84-4-100 26-92 38-66 52-54 50-24 64 14Z" fill="#8fb0b2" />
      <path d="M26-92L38-66 52-54 50-24 64 14H18L26-20 14-46 22-70Z" fill="#6c9299" />
      <path d="M-34-52L-24-30-34 0-28 14H-62L-50-40Z" fill="#a9c6c6" />
      <path d="M-10-88L-4-62-14-44M34-40L28-22M-20-16L-10-4" fill="none" stroke="#3f6a78" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M4-90Q0-66 6-48T0-14Q-4 0 12 10" fill="none" stroke="#ffd166" strokeWidth="3" strokeLinecap="round" />
      {[[4, -84], [5, -52], [1, -20]].map(([x, y]) => (
        <rect key={y} x={x - 4} y={y - 6} width="8" height="13" rx="4" fill="none" stroke="#e8f4f1" strokeWidth="2.4" />
      ))}
      <circle className="sc-up" cx="3" cy="-8" r="6" fill="#ff6b6b" stroke="#fff" strokeWidth="2.6" />
      <ellipse cx="0" cy="14" rx="78" ry="5" fill="#0a2c31" opacity=".4" />
    </>
  ),
  diving: (
    <svg x="-68" y="-70" width="136" height="77" viewBox="0 0 230 130" overflow="visible">
      <DiveBoat />
    </svg>
  ),
  paddling: (
    <svg x="-44" y="-30" width="88" height="35" viewBox="0 0 150 60" overflow="visible">
      <Kayak />
    </svg>
  ),
  biking: (
    <>
      {wheel(-25)}
      {wheel(26)}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-25-15L-2-14 17-34H-10L-25-15M-13-40L-2-14" stroke="#ffc53d" strokeWidth="3.2" />
        <path d="M15-43L19-31 26-15" stroke="#fff1c4" strokeWidth="3" />
        <path d="M13-44L22-46 25-42" stroke="#1f0838" strokeWidth="3" />
        <path d="M-20-41H-6" stroke="#1f0838" strokeWidth="4.4" />
        <path d="M-2-14L3-7H8" stroke="#f5d0fe" strokeWidth="2.2" />
      </g>
      <circle cx="-2" cy="-14" r="4.2" fill="none" stroke="#f5d0fe" strokeWidth="2" />
    </>
  ),
  tennis: (
    <Field rim="#2f9a78" edge="#1c6a55" fill="#2a72cf">
      <path d="M-80 13.5L-66-6.5H66L80 13.5ZM-77 10H77M-68-3.8H68M-41 10L-37-3.8M41 10L37-3.8M-39 3H39" fill="none" stroke="#fff" strokeWidth="1.3" />
      <Net h={20} />
      <Hitters x={62} t={0.95} left={<Racket c="#ff6b4a" />} right={<Racket c="#ffc53d" />} />
      <Rally w={52} h={30} t={0.95} y={-24}>
        <circle r="4.2" fill="#e4f24d" />
      </Rally>
    </Field>
  ),
  volleyball: (
    <Field rim="#f1d596" edge="#c79d57">
      <path d="M-79 13L-66-6H66L79 13Z" fill="none" stroke="#2466bf" strokeWidth="1.8" />
      <path d="M-60 6q5-3 10 0M-34-1q4-2 8 0M40 8q5-3 10 0M58 0q4-2 8 0" fill="none" stroke="#dcb872" strokeWidth="1.8" strokeLinecap="round" />
      <Net h={56} tape="#ffc53d" />
      <Rally w={50} h={62} t={1.25} y={-12}>
        <g className="sc-spin">
          <circle r="9.5" fill="#fff6d6" />
          <path d="M-9.3 2A9.5 9.5 0 0 0 9 3Q0-2-9.3 2Z" fill="#ffc53d" />
          <path d="M0-9.5Q4-3 0 0Q-6 1-9.3 2M0 0Q6 0 9 3" fill="none" stroke="#2466bf" strokeWidth="1.3" />
        </g>
      </Rally>
    </Field>
  ),
  basketball: (
    <Field rim="#e98a5b" edge="#a8542d" fill="#d9713f">
      <path d="M-80 13.5L-66-6.5H66L80 13.5ZM30 13.5L26-6.5" fill="none" stroke="#fff" strokeWidth="1.3" />
      <path d="M62 10V-84Q62-90 56-90H50" fill="none" stroke="#9fb8c2" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M36-76L52-84V-118L36-110Z" fill="#fff" />
      <path d="M46-81L52-84V-118L46-115Z" fill="#c9dde0" />
      <path d="M40-84L48-88V-101L40-97Z" fill="none" stroke="#e4532f" strokeWidth="2.4" />
      <path d="M11-80L16-60H28L33-80M16-79L22-60M28-79L22-60M13-72H31" fill="none" stroke="#fff" strokeWidth="1.3" opacity=".85" />
      <g className="sc-shot">
        <g className="sc-shot-y">
          <circle r="8.5" cy="0" fill="#f08a3c" />
          <path d="M0-8.5V8.5M-8.5 0H8.5M-6-6Q-1 0-6 6M6-6Q1 0 6 6" fill="none" stroke="#7c3411" strokeWidth="1.2" />
        </g>
      </g>
      <path d="M10-80a12 3.6 0 0 0 24 0" fill="none" stroke="#e4532f" strokeWidth="3" strokeLinecap="round" />
    </Field>
  ),
  soccer: (
    <Field rim="#4faf5f" edge="#2c7440">
      <path d="M-62 18L-51-10H-28L-34 18ZM-8 18L-7-10H16L20 18Z" fill="#5fc06e" />
      <path d="M48 18L41-10" stroke="#fff" strokeWidth="1.6" />
      <path d="M52 13V-34L41-52V-8L66-8 82 13ZM52-34L82 13M41-52L66-8" fill={FOAM} fillOpacity=".22" />
      <path d="M52-24L77 6M52-12L70 13M52 0L60 13M60-21L56-28M66-12V13M59-23V13M74 1V13M52-2H72M52-13H65M45-46L70-4M41-38L58-8M41-24L50-8" fill="none" stroke={FOAM} strokeWidth=".9" opacity=".75" />
      <path d="M41-8V-52L52-34V13" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M52-34L82 13H52" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <g className="sc-goal">
        <g className="sc-goal-y">
          <circle r="7.5" cy="2" fill="#fff" />
          <path d="M0-2L3.7 .8 2.3 5H-2.3L-3.7 .8ZM0-2V-5.5M3.7 .8L7.2 0M2.3 5L4.6 8M-2.3 5L-4.6 8M-3.7 .8L-7.2 0" fill="#22333f" stroke="#22333f" strokeWidth="1.2" />
        </g>
      </g>
    </Field>
  ),
  baseball: (
    <Field rim="#5fae5a" edge="#33713a">
      <path d="M-86 17Q-80-6-40-7-8-5-10 17Z" fill="#e2ab6d" />
      <path d="M-34 8l6-4 6 4-2 4h-8Z" fill="#fff" />
      <g transform="translate(-52 6)">
        <g className="sc-hit" style={{ '--t': '2.2s' } as CSSProperties}>
          <path d="M-2 0H2L6-44Q6-52 0-52T-6-44Z" fill="#d9a566" />
          <path d="M1 0H2L6-44Q6-52 0-52Q3-40 1 0Z" fill="#b57f40" />
          <path d="M-2.4 0H2.4" stroke="#8a5a2b" strokeWidth="3.4" strokeLinecap="round" />
        </g>
      </g>
      <g transform="translate(62 8)">
        <path d="M-17-4Q-22-22-17-32-14-37-10-32L-9-25Q-10-42-4-43 1-43 1-25 3-42 9-39 13-36 10-22 15-32 19-28 22-20 14-4 6 4-6 3-14 2-17-4Z" fill="#b5672f" />
        <path d="M-9-24L-9-14M1-24V-14M10-22L8-13M-14-8Q0 0 13-8" fill="none" stroke="#7c3f17" strokeWidth="1.7" strokeLinecap="round" />
      </g>
      <Rally w={44} h={52} t={1.1} y={-20}>
        <circle r="5.4" fill="#fff" />
        <path d="M-3.6-4Q-1 0-3.6 4M3.6-4Q1 0 3.6 4" fill="none" stroke="#e5484d" strokeWidth="1.1" />
      </Rally>
    </Field>
  ),
  tabletennis: (
    <>
      <ellipse cx="0" cy="15" rx="78" ry="6" fill="#0a2c31" opacity=".5" />
      <path d="M-54-14V14M54-14V14M-40-18V7M40-18V7" stroke="#0d2230" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M-72-14H72V-9H-72Z" fill="#123f86" />
      <path d="M-72-14L-56-31H56L72-14Z" fill="#2a72cf" />
      <path d="M-69.5-15.2L-55-30H55L69.5-15.2ZM-62-22.6H62" fill="none" stroke="#fff" strokeWidth="1.3" />
      <path d="M-4-13V-24L5-40V-30Z" fill={FOAM} opacity=".55" />
      <path d="M-4-13V-24L5-40V-31" fill="none" stroke="#fff" strokeWidth="1.8" />
      <Hitters x={76} y={-28} t={0.6} left={<Bat c="#e5484d" />} right={<Bat c="#22333f" />} />
      <Rally w={66} h={14} t={0.6} y={-42}>
        <circle r="3.2" fill="#fff" />
      </Rally>
    </>
  ),
  iceskating: (
    <>
      <path d="M-94 6V16Q-60 27 0 27T94 16V6Z" fill="#6fa9bd" />
      <ellipse cx="0" cy="6" rx="94" ry="15" fill="#d8f1f7" />
      <ellipse cx="0" cy="5" rx="82" ry="11.5" fill="#f3fcff" />
      <path d="M-50 4Q-20-4 6 5T56 3M-34 11Q0 5 30 11" fill="none" stroke="#a9d6e3" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M-86-2V-15Q-50-27 0-27T86-15V-2Q50-13 0-13T-86-2Z" fill={FOAM} opacity=".9" />
      <path d="M-86-13V-17Q-50-29 0-29T86-17V-13Q50-25 0-25T-86-13Z" fill="#e5484d" />
      <g className="sc-glide">
        <path d="M-13-34H4Q4-20 10-18 21-15 21-8V-4H-13Z" fill="#fff" />
        <path d="M-13-34H-6Q-8-16-6-4H-13Z" fill="#c4dbe3" />
        <path d="M-2-29H4M-1-24H5M1-19H8" stroke="#e5484d" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M-14-5H21V-1H-14Z" fill="#22424f" />
        <path d="M-8 0V4M14 0V4M-15 6H20Q26 6 27 1" fill="none" stroke="#5f7f8c" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </>
  ),
  golf: (
    <Field rim="#3f9d55" edge="#246338">
      <path d="M-30 14Q-12-7 30-6 74-4 74 8 60 17 14 16-24 17-30 14Z" fill="#6fcb74" />
      <path d="M-78 13Q-76 3-58 3-44 4-46 9-54 16-78 13Z" fill="#f1d596" />
      <ellipse cx="40" cy="4" rx="7" ry="2.6" fill="#14402a" />
      <path d="M40 4V-66" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <path className="hs-flag-cloth" style={{ transformOrigin: '40px -56px' }} d="M41-66L70-56 41-45Z" fill="#e5484d" />
      <g className="sc-putt">
        <circle r="4" cy="4" fill="#fff" />
      </g>
    </Field>
  ),
  skateboarding: (
    <>
      <path d="M-92 20V-44H-72Q-68 6-22 8H22Q68 6 72-44H92V20Z" fill="#8aa3ad" />
      <path d="M-72-44Q-68 6-22 8H22Q68 6 72-44H67Q62 0 20 2H-20Q-62 0-67-44Z" fill="#c9d8dc" />
      <path d="M-92 12H92V20H-92Z" fill="#5f7f8c" />
      <path d="M-93-45H-71M71-45H93" stroke="#ffc53d" strokeWidth="4" strokeLinecap="round" />
      <path d="M-84-28h8M-84-14h12M76-28h8M72-14h12" stroke="#5f7f8c" strokeWidth="2" strokeLinecap="round" />
      <g className="sc-pipe">
        <g transform="translate(0 -4)">
          <path d="M-22-6Q-17-1-12-1H12Q17-1 22-6" fill="none" stroke="#e5484d" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="-10" cy="4" r="3.3" fill="#ffc53d" />
          <circle cx="10" cy="4" r="3.3" fill="#ffc53d" />
        </g>
      </g>
    </>
  ),
  running: (
    <>
      <path d="M-46 8V-58M46 8V-58" stroke={FOAM} strokeWidth="5" strokeLinecap="round" />
      <path d="M-52-76H52V-52H-52Z" fill="#e11d48" />
      <path d="M-52-58H52V-52H-52Z" fill="#a30f33" />
      {[-46, -34, 28, 40].map((x) => (
        <path key={x} d={`M${x}-74h6v6h-6ZM${x + 6}-68h6v6h-6Z`} fill="#fff" />
      ))}
      <path d="M-15-67H15" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i ? 13 : -17} 6)`}>
          <g className="sc-run" style={{ animationDelay: `${i * -0.26}s` }}>
            <path d="M-13-15Q-8-12-3-17L6-9Q14-7 14-1H-13Z" fill={i ? '#ffc53d' : '#38bdf8'} />
            <path d="M-14-1H15V1Q15 3 12 3H-11Q-14 3-14-1Z" fill="#fff" />
            <path d="M0-12L3-14M3-9L6-11" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </g>
      ))}
    </>
  ),
  riding: (
    <>
      <ellipse cx="0" cy="12" rx="84" ry="6" fill="#0a2c31" opacity=".45" />
      <g className="sc-horse">
        <path className="sc-tail" style={{ transformOrigin: '-38px -44px' }} d="M-36-48Q-52-46-52-26-53-14-47-8-45-26-35-34Z" fill="#3b2114" />
        <path d="M-33-26L-35 8H-27L-22-22ZM20-22L22 8H30L31-26Z" fill="#6b3d1f" />
        <path d="M-26-26L-22 10H-14L-13-24ZM12-24L11 10H19L23-24Z" fill="#8a5230" />
        <path d="M-40-38Q-38-54-18-52 0-48 16-54L36-86Q40-93 50-92L70-76Q74-71 70-67 66-64 60-67L50-70Q44-60 38-46 36-24 18-20-4-15-24-18-41-22-40-38Z" fill="#a5663c" />
        <path d="M-40-34Q-10-24 38-42 36-24 18-20-4-15-24-18-39-21-40-34Z" fill="#8a5230" />
        <path d="M14-54Q22-78 36-92 40-97 46-95L42-88Q34-70 24-52Z" fill="#3b2114" />
        <path d="M42-91L46-101 51-91Z" fill="#a5663c" />
        <circle cx="54" cy="-82" r="1.9" fill="#1f120a" />
        <path d="M58-86L56-67M50-72L66-70" fill="none" stroke="#e5484d" strokeWidth="1.8" />
        <path d="M-14-53Q-2-46 8-52L10-36H-14Z" fill="#e5484d" />
        <path d="M-12-55Q-2-50 8-56 10-50 5-48-6-46-12-50Z" fill="#3b2114" />
        <path d="M-35 6H-27V11H-35ZM22 6H30V11H22ZM-22 8H-14V13H-22ZM11 8H19V13H11Z" fill="#22160e" />
      </g>
      <path d="M-86-12H86M-86 2H86" stroke={FOAM} strokeWidth="4" strokeLinecap="round" />
      <path d="M-80 16V-20M-40 16V-20M0 16V-20M40 16V-20M80 16V-20" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  skiing: (
    <>
      <path d="M-46 8Q-30-6 0-6T46 8Q20 14-6 13T-46 8Z" fill="#f3f6ee" />
      <g fill="none" strokeLinecap="round">
        <path d="M-20 4L10-60Q13-67 19-66" stroke="#e5484d" strokeWidth="5" />
        <path d="M18 5L-10-60Q-13-67-19-66" stroke="#38bdf8" strokeWidth="5" />
        <path d="M-32 6L-26-44M32 6L26-44" stroke={FOAM} strokeWidth="2.2" />
        <path d="M-26-44V-50M26-44V-50" stroke="#ffc53d" strokeWidth="4.4" />
      </g>
      <path className="hs-flag-cloth" style={{ transformOrigin: '-54px -26px' }} d="M-54-36H-38V-18H-54Z" fill="#e5484d" />
      <path d="M-54 8V-38" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} className="sc-snow" cx={-40 + i * 20} cy="-84" r="2.2" fill="#fff" style={{ animationDelay: `${-i * 0.9}s` }} />
      ))}
    </>
  ),
  surfing: (
    <g className="sc-bob">
      <path d="M-92 10Q-58 6-40-16-18-50 24-50 54-48 60-24 52-36 36-32 22-26 30-10 44 6 92 9V16H-92Z" fill="#2aa7c4" />
      <path d="M-60 10Q-30-2-14-24 0-42 26-42 16-28 20-10 28 6 60 10Z" fill="#1b86a8" />
      <path d="M-38-14Q-18-50 24-50 54-48 60-24 63-14 56-12 52-16 54-22 48-36 36-34 28-42 16-41-14-38-38-14Z" fill="#f4fbfa" />
      <circle cx="52" cy="-6" r="4.5" fill="#f4fbfa" />
      <circle cx="42" cy="1" r="3.2" fill="#f4fbfa" />
      <g className="sc-surf">
        <path d="M-32 0Q-10-13 30-9 18 4-8 5-26 5-32 0Z" fill="#ffc53d" />
        <path d="M-32 0Q-4-3 30-9 18 4-8 5-26 5-32 0Z" fill="#f97316" />
        <path d="M-14 5l-3 7 9-6Z" fill="#0b2a3c" />
      </g>
      <path d="M-92 10Q-60 8-40 13T0 12 46 13 92 9" fill="none" stroke="#dff6f8" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  sailing: (
    <g className="sc-bob">
      <path d="M4 0V-104" stroke={FOAM} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M0-98Q-36-52-46-14L0-10Z" fill="#fff" />
      <path d="M0-98Q-14-52-12-11L0-10Z" fill="#cfe0e2" />
      <path d="M-29-46L0-42V-32L-34-36Z" fill="#2a72cf" />
      <path d="M8-88Q34-50 40-14L8-10Z" fill="#e5484d" />
      <path d="M8-88Q18-50 18-11L8-10Z" fill="#b8323a" />
      <path className="hs-flag-cloth" style={{ transformOrigin: '4px -102px' }} d="M5-108L22-103 5-98Z" fill="#ffc53d" />
      <path d="M-54-4H60Q50 16 32 18H-30Q-46 14-54-4Z" fill={FOAM} />
      <path d="M-51 4H56Q46 17 32 18H-30Q-44 15-51 4Z" fill="#1e58a8" />
    </g>
  ),
  fishing: (
    <>
      <path d="M-16 8L-10-14H10L16 8Z" fill="#8a5230" />
      <path d="M0-14L10-14 16 8H4Z" fill="#6b3d1f" />
      <path d="M-34 8V-6H-20V8Z" fill="#b9d2d4" />
      <path d="M-34-6Q-27-18-20-6" fill="none" stroke="#e8f4f1" strokeWidth="1.8" />
      <g className="sc-rod" style={{ transformOrigin: '0px -10px' }}>
        <path d="M-10 0L4-24" stroke="#22333f" strokeWidth="5" strokeLinecap="round" />
        <circle cx="0" cy="-12" r="4.4" fill="#ffc53d" />
        <path d="M4-24Q24-66 66-70" fill="none" stroke="#f97316" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M66-70Q70-30 68 20" fill="none" stroke="#fff" strokeWidth=".9" />
      </g>
      <g className="sc-float">
        <circle cx="68" cy="22" r="5" fill="#fff" />
        <path d="M63 22a5 5 0 0 1 10 0Z" fill="#e5484d" />
      </g>
      <g className="sc-jump">
        <svg x="22" y="0" width="34" height="19" viewBox="0 0 90 50" overflow="visible">
          <Fish a="#ff8c42" b="#e06a24" />
        </svg>
      </g>
    </>
  ),
  rowing: (
    <g className="sc-bob">
      <g className="sc-oar" style={{ transformOrigin: '-6px -12px' }}>
        <path d="M-6-12L-52 8" stroke="#d9a566" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M-46 3L-66 9-63 16-44 8Z" fill="#ffc53d" />
      </g>
      <path d="M-58-12Q0 2 58-14 54 14 34 15H-36Q-54 12-58-12Z" fill="#a5663c" />
      <path d="M-56-3Q0 10 56-5 51 14 34 15H-36Q-50 12-56-3Z" fill="#7c4726" />
      <path d="M-50-9Q0 3 50-11 20-14 0-14T-50-9Z" fill="#4e2a15" />
      <path d="M-26-11L-20-1M20-12L16-2" stroke="#e8c79a" strokeWidth="5" />
      <g className="sc-oar" style={{ transformOrigin: '6px -10px' }}>
        <path d="M6-10L46 18" stroke="#e8c79a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M38 10L60 21 56 29 36 17Z" fill="#ffc53d" />
      </g>
    </g>
  ),
  swimming: (
    <g className="sc-bob">
      {[-84, -70, -56, -42, 42, 56, 70, 84].map((x, i) => (
        <rect key={x} x={x - 6} y={-1 + Math.abs(x) * 0.02} width="12" height="7" rx="3.5" fill={i % 2 ? '#fff' : '#e5484d'} />
      ))}
      <ellipse cx="0" cy="0" rx="34" ry="14" fill="#ff7b9c" />
      <path d="M-34 0A34 14 0 0 0 34 0 34 20 0 0 1-34 0Z" fill="#d94a72" />
      <path d="M-26-9L-15-4M26-9L15-4M-16 12L-10 5M16 12L10 5M0-14V-6" stroke="#fff" strokeWidth="7" />
      <ellipse cx="0" cy="-1" rx="17" ry="6" fill="#1d7b97" />
      <path d="M-12 1Q-6-2 0 1T12 1" fill="none" stroke="#9be0ea" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  snorkeling: (
    <g className="sc-bob">
      <path d="M36-16V-58Q36-68 46-68" fill="none" stroke="#ffc53d" strokeWidth="7" strokeLinecap="round" />
      <path d="M36-58Q36-68 46-68" fill="none" stroke="#e5484d" strokeWidth="7" strokeLinecap="round" />
      <path d="M36-18Q36 6 14 10" fill="none" stroke="#e0a02c" strokeWidth="7" strokeLinecap="round" />
      <path d="M-46-28Q-46-38-36-38H18Q28-38 28-28V-16Q28-2 14-2 6-2 1-9-4-15-9-15T-19-9Q-24-2-32-2-46-2-46-16Z" fill="#0b2a3c" />
      <path d="M-40-28Q-40-32-36-32H-13V-20Q-19-19-23-12-26-8-32-8-40-8-40-16ZM-7-32H18Q22-32 22-28V-16Q22-8 14-8 8-8 5-12 1-19-7-20Z" fill="#7fe3ee" />
      <path d="M-36-28L-28-28-36-16ZM-2-28L8-28-1-23Z" fill="#fff" opacity=".8" />
      {[0, 1, 2].map((i) => (
        <circle key={i} className="sc-bubble" cx={50 + i * 5} cy="-60" r={2.4 + i} fill="none" stroke="#dff6f8" strokeWidth="1.6" style={{ animationDelay: `${-i * 0.8}s` }} />
      ))}
    </g>
  ),
};

export const hasSport = (value: string) => value in ART;

export function Sport({ value, className = '' }: { value: string; className?: string }) {
  return (
    <Layers box={[-100, -100, 200, 130]} className={`sc ${className}`}>
      {ART[value]}
    </Layers>
  );
}

// the scene on a small stage, with sky and grass or water
export function SportStage({ value, small = false, className = '' }: { value: string; small?: boolean; className?: string }) {
  const a = activityOf(value);
  return (
    <div key={value} className={`sc-stage ${small ? 'is-small' : ''} ${className}`} data-water={a.group === 'water'} style={{ '--c': a.color } as CSSProperties} aria-hidden="true">
      <Sport value={a.value} />
    </div>
  );
}
