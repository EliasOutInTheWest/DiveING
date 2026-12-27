import type { CSSProperties } from 'react';

// The few things on the start page that move by themselves. Flat shapes like the rest of the
// drawings (tools/art). There are no people in them on purpose: whoever moves on the map is a dot.
// Moving parts have the class "ac-…", the movement itself is in hero.css.

type P = { className?: string; style?: CSSProperties };

export function DiveBoat({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 230 130" className={`ac ${className}`} style={style} aria-hidden="true">
      <path d="M66 78V20" stroke="#e8f4f1" strokeWidth="3.4" strokeLinecap="round" />
      <g className="ac-wave" style={{ transformOrigin: '66px 32px' }}>
        <path d="M67 20h36v22H67Z" fill="#e5484d" />
        <path d="M67 20h9l27 17v5h-9L67 26Z" fill="#fff" />
      </g>
      <path d="M106 78l8-34h48l14 34Z" fill="#e8f4f1" />
      <path d="M146 44h16l14 34h-22Z" fill="#b9d2d4" />
      <path d="M102 36h64a4 4 0 0 1 4 4v7H98v-7a4 4 0 0 1 4-4Z" fill="#f97316" />
      <path d="M118 52h17v15h-20Z M140 52h15l6 15h-21Z" fill="#17465e" />
      {[74, 85, 96].map((x) => (
        <g key={x}>
          <rect x={x - 4} y="58" width="8" height="20" rx="4" fill="#ffc53d" />
          <rect x={x - 2} y="54" width="4" height="6" rx="1.5" fill="#22424f" />
        </g>
      ))}
      <path d="M22 76h184q12 0 20-7-12 35-42 41H48Q27 105 22 76Z" fill="#e8f4f1" />
      <path d="M24 86h193q-13 20-33 24H48Q31 106 24 86Z" fill="#f97316" />
      <path d="M31 98h177q-11 10-24 12H48Q38 107 31 98Z" fill="#c4540c" />
      <rect x="10" y="70" width="13" height="25" rx="4" fill="#22424f" />
    </svg>
  );
}

export function Kayak({ className = '', style, color = '#ffd166', shade = '#e0a43a' }: P & { color?: string; shade?: string }) {
  return (
    <svg viewBox="0 0 150 60" className={`ac ${className}`} style={style} aria-hidden="true">
      <circle cx="75" cy="22" r="10" fill="#e5484d" stroke="#fff" strokeWidth="3.4" />
      <g className="ac-paddle" style={{ transformOrigin: '75px 32px' }}>
        <path d="M36 46L114 18" stroke="#e8f4f1" strokeWidth="4" strokeLinecap="round" />
        <path d="M42 39q-13-1-20 11 13 5 23-4Z M108 25q13 1 20-11-13-5-23 4Z" fill="#0ea5e9" />
      </g>
      <path d="M3 36q34 6 72 6t72-6q-15 19-43 19H46Q18 55 3 36Z" fill={color} />
      <path d="M14 46q28 4 61 4t61-4q-12 9-32 9H46q-20 0-32-9Z" fill={shade} />
    </svg>
  );
}

export function Canoe({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 260 90" className={`ac ${className}`} style={style} aria-hidden="true">
      <path d="M8 18q30 22 122 22T252 18q-6 34-34 44H42Q14 52 8 18Z" fill="#e5484d" />
      <path d="M8 18q30 22 122 22T252 18q-1 8-4 16-32 18-118 18T12 34Q9 26 8 18Z" fill="#ff7b6b" />
      <path d="M22 26q36 12 108 12t108-12q-40 22-108 22T22 26Z" fill="#8f1d26" />
      <path d="M78 34l8 12M174 46l8-12" stroke="#d9a566" strokeWidth="7" />
      <path d="M60 22L188 44" stroke="#d9a566" strokeWidth="6" strokeLinecap="round" />
      <path d="M34 15q-6 9 3 13l26 5q8-1 5-8t-12-9-22-1Z" fill="#c08d4b" />
      <path d="M28 70h204M58 80h138" stroke="#a5f3e6" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function Orca({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 340 170" className={`ac ${className}`} style={style} aria-hidden="true">
      <g className="ac-fluke" style={{ transformOrigin: '92px 96px' }}>
        <path d="M100 82Q66 88 44 78 28 58 4 56q2 20 24 34-22 10-28 30 24 2 46-18 26 6 56-2Z" fill="#0b2233" />
      </g>
      <path d="M176 56Q172 20 146 4q-4 26 0 56Z" fill="#0b2233" />
      <path d="M78 90Q124 54 200 50q74-2 112 26 16 12 12 22-6 14-32 20-60 16-124 6Q112 116 78 90Z" fill="#0b2233" />
      <path d="M322 100q-6 12-30 18-60 16-124 6-18-3-34-9 14-14 46-10 30 6 60 4 40-2 62-13 14-2 20 4Z" fill="#f2f7f5" />
      <path d="M134 115q-10-16-34-22 24-4 42 4 14 6 12 12Z" fill="#f2f7f5" />
      <path d="M252 72q16-8 30 0 8 6 0 9-18 3-28 0-8-4-2-9Z" fill="#f2f7f5" />
      <path d="M150 58q22-8 40-4-4 12-22 14-16 0-18-10Z" fill="#5f8496" />
      <circle cx="292" cy="87" r="3.4" fill="#f2f7f5" />
      <g className="ac-flip" style={{ transformOrigin: '226px 112px' }}>
        <path d="M242 108q-6 42-38 54-14-4-12-22 6-24 24-36Z" fill="#0b2233" />
      </g>
    </svg>
  );
}

// one fish, looking to the right
export function Fish({ className = '', style, a = '#ffd166', b = '#f59e0b' }: P & { a?: string; b?: string }) {
  return (
    <svg viewBox="0 0 90 50" className={`ac ${className}`} style={style} aria-hidden="true">
      <path className="ac-tail" style={{ transformOrigin: '28px 25px' }} d="M30 25L4 6q7 19 0 38Z" fill={b} />
      <path d="M40 12q12-13 28-5Z M46 40q8 10 18 5Z" fill={b} />
      <path d="M22 25Q42 5 64 8q18 3 24 17-6 14-24 17-22 3-42-17Z" fill={a} />
      <path d="M22 25q20 20 42 17 18-3 24-17-34 12-66 0Z" fill={b} opacity=".55" />
      <circle cx="73" cy="21" r="3.6" fill="#0b2233" />
    </svg>
  );
}

export function Flame({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 40 50" className={`ac ${className}`} style={style} aria-hidden="true">
      <path className="hs-flame" d="M20 48C6 46 3 34 10 25c4-6 4-13 8-22 6 9 18 17 17 31-1 10-7 14-15 14Z" fill="#ff7a1a" />
      <path className="hs-flame hs-flame-2" d="M20 48c-8-2-9-10-4-16 2-4 3-8 4-13 5 7 10 13 8 21-1 5-4 8-8 8Z" fill="#ffe08a" />
    </svg>
  );
}
