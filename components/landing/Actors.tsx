import type { CSSProperties } from 'react';

// The little figures of the start page, drawn once and used everywhere: in the hero, in the six worlds
// and in the phone. Each one is a small SVG of its own, so moving it never repaints the landscape.
// Moving parts have the class "ac-…", the movement itself is in landing.css.

type P = { className?: string; style?: CSSProperties };

export function Diver({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 220 110" className={`ac ac-diver ${className}`} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="ac-suit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d7f9c" />
          <stop offset="0.35" stopColor="#1d3f58" />
          <stop offset="1" stopColor="#0a1f30" />
        </linearGradient>
        <linearGradient id="ac-tank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.4" stopColor="#ffc53d" />
          <stop offset="1" stopColor="#b5730a" />
        </linearGradient>
        <linearGradient id="ac-fin" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#ff9a3c" />
          <stop offset="1" stopColor="#e2560f" />
        </linearGradient>
      </defs>
      {/* far leg, far arm */}
      <g className="ac-leg ac-leg-b" style={{ transformOrigin: '92px 58px' }}>
        <path d="M92 58 L56 66 L36 62" fill="none" stroke="#0c2436" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M38 56 L2 52 Q-4 63 4 72 L38 69 Z" fill="#b8480e" />
      </g>
      <path d="M140 54 L152 72 L172 74" fill="none" stroke="#0c2436" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      {/* near leg */}
      <g className="ac-leg ac-leg-a" style={{ transformOrigin: '92px 54px' }}>
        <path d="M92 55 L58 50 L37 54" fill="none" stroke="url(#ac-suit)" strokeWidth="13.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M92 50 L58 45.5" stroke="#5fb6e8" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <path d="M40 47 L4 40 Q-3 51 3 62 L40 61 Z" fill="url(#ac-fin)" />
        <path d="M34 50 L8 46 M34 54 L6 53 M34 58 L8 59" stroke="#7a2c06" strokeWidth="1.4" opacity="0.55" />
      </g>
      {/* body */}
      <path d="M86 47 Q112 36 144 42 Q156 46 154 56 Q150 67 134 68 Q108 70 88 64 Q80 55 86 47 Z" fill="url(#ac-suit)" />
      <path d="M92 60 Q118 66 146 60" fill="none" stroke="#38bdf8" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M126 41 Q122 54 128 68" fill="none" stroke="#071724" strokeWidth="5" />
      {/* tank */}
      <rect x="88" y="26" width="52" height="16" rx="8" fill="url(#ac-tank)" transform="rotate(3 114 34)" />
      <path d="M101 26.5 L100.5 42 M124 27.6 L123.5 43" stroke="#4a3204" strokeWidth="3" opacity="0.6" />
      <path d="M140 35 L146 36.5" stroke="#d7e3ea" strokeWidth="5" strokeLinecap="round" />
      <path d="M146 36 Q166 28 173 52" fill="none" stroke="#0a1722" strokeWidth="2.6" />
      {/* head */}
      <circle cx="162" cy="44" r="13" fill="url(#ac-suit)" />
      <path d="M163 36 Q176 34 178 42 Q178 50 168 50 Q162 48 163 36 Z" fill="#ffd08a" />
      <rect x="164" y="36.5" width="13" height="10.5" rx="4" fill="#8fe3ff" stroke="#ff7a2f" strokeWidth="2.4" />
      <path d="M167 39.5 L171 39" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M150 42 L164 41" stroke="#ff7a2f" strokeWidth="2.6" />
      <rect x="172" y="49" width="8" height="6" rx="2.6" fill="#22333f" />
      {/* near arm with the torch */}
      <path d="M142 56 L156 70 L180 66" fill="none" stroke="url(#ac-suit)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="182" cy="65.5" r="4.6" fill="#0a1722" />
      <path d="M183 60.5 L196 58 L197 70 L184 69.5 Z" fill="#2b3f4c" />
      <ellipse cx="197" cy="64" rx="2.8" ry="6.4" fill="#fffbe0" />
    </svg>
  );
}

export function Turtle({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 170 110" className={`ac ac-turtle ${className}`} style={style} aria-hidden="true">
      <defs>
        <radialGradient id="ac-shell" cx="0.55" cy="0.1" r="1">
          <stop offset="0" stopColor="#e6d08a" />
          <stop offset="0.45" stopColor="#8a8f4c" />
          <stop offset="1" stopColor="#2c4a38" />
        </radialGradient>
        <linearGradient id="ac-tskin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7dba0" />
          <stop offset="1" stopColor="#4a7a5c" />
        </linearGradient>
      </defs>
      <path className="ac-flip ac-flip-b" style={{ transformOrigin: '108px 60px' }} d="M106 58 Q118 76 108 100 Q98 88 96 66 Z" fill="#3a634c" />
      <path d="M40 62 Q22 66 10 80 Q26 84 48 72 Z" fill="url(#ac-tskin)" />
      <path d="M122 50 Q136 36 150 40 Q162 44 160 53 Q156 62 142 61 Q132 62 122 62 Z" fill="url(#ac-tskin)" />
      <circle cx="149" cy="48" r="2.6" fill="#0c2430" />
      <circle cx="149.8" cy="47.2" r="0.9" fill="#fff" />
      <path d="M160 53 Q152 56 146 55" fill="none" stroke="#31553f" strokeWidth="1.6" />
      <path d="M36 62 Q46 30 86 28 Q122 30 128 58 Q100 76 66 74 Q46 72 36 62 Z" fill="url(#ac-shell)" />
      <path d="M36 62 Q66 70 128 58 Q100 76 66 74 Q46 72 36 62 Z" fill="#e9dfae" opacity="0.75" />
      <path d="M58 37 L68 50 L56 65 M68 50 L88 48 L98 60 M88 48 L92 29 M88 48 L104 42 L118 42 M68 50 L74 30" fill="none" stroke="#2c4a38" strokeWidth="2.4" strokeLinejoin="round" opacity="0.7" />
      <path className="ac-flip" style={{ transformOrigin: '108px 60px' }} d="M114 56 Q110 84 84 102 Q82 82 98 60 Z" fill="url(#ac-tskin)" />
    </svg>
  );
}

export function Kayak({ className = '', style, color = '#ff8a2b' }: P & { color?: string }) {
  return (
    <svg viewBox="0 0 170 90" className={`ac ac-kayak ${className}`} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="ac-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#3a1204" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path d="M66 62 Q64 38 76 34 L92 34 Q102 38 100 62 Z" fill="#0f766e" />
      <path d="M68 44 L99 44 L99 56 L67 56 Z" fill="#ffd166" />
      <path d="M82 34 L82 62" stroke="#b5730a" strokeWidth="2" />
      <circle cx="85" cy="24" r="8.6" fill="#f0b98a" />
      <path d="M75.5 23 Q76 12 86 12 Q95 13 94.5 21 L101 22.5 L94 24 Z" fill="#dc2626" />
      <g className="ac-paddle" style={{ transformOrigin: '88px 45px' }}>
        <path d="M34 66 L140 26" stroke="#f3e3c3" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M38 61 Q24 62 17 74 Q32 78 43 68 Z" fill="#0ea5e9" />
        <path d="M136 31 Q149 29 156 17 Q141 13 131 24 Z" fill="#0ea5e9" />
        <path d="M72 42 L64 53 M96 40 L108 38" stroke="#0b5a54" strokeWidth="7" strokeLinecap="round" />
        <circle cx="64" cy="54.5" r="3.8" fill="#f0b98a" />
        <circle cx="110" cy="37.5" r="3.8" fill="#f0b98a" />
      </g>
      <path d="M4 58 Q40 60 60 58 L108 58 Q136 59 167 54 Q146 75 104 76 L62 76 Q26 75 4 58 Z" fill={color} />
      <path d="M4 58 Q40 60 60 58 L108 58 Q136 59 167 54 Q146 75 104 76 L62 76 Q26 75 4 58 Z" fill="url(#ac-hull)" />
      <path d="M22 65 Q84 70 150 62" fill="none" stroke="#fff" strokeWidth="1.8" opacity="0.7" />
      <ellipse cx="83" cy="59" rx="22" ry="3.6" fill="#5a2407" />
    </svg>
  );
}

export function DiveBoat({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 230 130" className={`ac ac-dboat ${className}`} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="ac-bhull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#d5e6ea" />
          <stop offset="1" stopColor="#7fa0ad" />
        </linearGradient>
        <linearGradient id="ac-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bdf0ff" />
          <stop offset="1" stopColor="#1c5a78" />
        </linearGradient>
      </defs>
      <path d="M60 78 L60 22" stroke="#e8f4f1" strokeWidth="2.6" />
      <g className="ac-wave" style={{ transformOrigin: '60px 32px' }}>
        <path d="M60 22 L98 22 L98 44 L60 44 Z" fill="#dc2626" />
        <path d="M60 22 L68 22 L98 40 L98 44 L90 44 L60 26 Z" fill="#fff" />
      </g>
      <path d="M104 78 L112 44 L160 44 L176 78 Z" fill="#f5fbfb" />
      <path d="M106 38 L164 38 Q168 38 168 43 L168 46 L104 46 L104 42 Q104 38 106 38 Z" fill="#f97316" />
      <path d="M113 51 L132 51 L132 66 L109.5 66 Z M137 51 L157 51 L164 66 L137 66 Z" fill="url(#ac-glass)" />
      {[72, 81, 90].map((x) => (
        <g key={x}>
          <rect x={x - 3.4} y="60" width="7" height="20" rx="3.4" fill="#ffc53d" />
          <rect x={x - 1.8} y="56" width="3.6" height="5" rx="1.4" fill="#33505e" />
        </g>
      ))}
      <path d="M22 76 L206 76 Q218 76 226 70 Q214 104 184 110 L46 110 Q26 106 22 76 Z" fill="url(#ac-bhull)" />
      <path d="M23 82 L217 82 Q214 90 209 95 L28 95 Q24 90 23 82 Z" fill="#0369a1" />
      <path d="M22 76 L206 76 Q218 76 226 70" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M176 76 L176 63 L206 66 L206 76 M191 65 L191 76" fill="none" stroke="#dfeef0" strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="10" y="72" width="13" height="24" rx="4" fill="#22333f" />
    </svg>
  );
}

export function Biker({ className = '', style }: P) {
  const wheel = (cx: number) => (
    <g>
      <circle cx={cx} cy="82" r="21" fill="none" stroke="#10202b" strokeWidth="6" />
      <circle cx={cx} cy="82" r="21" fill="none" stroke="#5d7482" strokeWidth="1.4" />
      <g className="ac-spin" style={{ transformOrigin: `${cx}px 82px` }}>
        <path d={`M${cx - 18} 82 H${cx + 18} M${cx} 64 V100 M${cx - 12.7} 69.3 L${cx + 12.7} 94.7 M${cx + 12.7} 69.3 L${cx - 12.7} 94.7`} stroke="#cfdde4" strokeWidth="1.1" />
      </g>
      <circle cx={cx} cy="82" r="3" fill="#e8f4f1" />
    </g>
  );
  return (
    <svg viewBox="0 0 150 112" className={`ac ac-biker ${className}`} style={style} aria-hidden="true">
      {wheel(32)}
      {wheel(118)}
      <path d="M32 82 L54 56 L64 82 L32 82 M54 56 L98 52 L64 82 M98 52 L118 82" fill="none" stroke="#b46bff" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M98 52 L94 42 L106 40 M46 51 L62 50" fill="none" stroke="#10202b" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 46 L74 60 L64 84" fill="none" stroke="#1c3a55" strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M58 85 L72 85" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M48 46 Q54 26 76 22 L84 30 Q68 40 60 52 Z" fill="#ff7a2f" />
      <path d="M78 27 L88 42 L103 41" fill="none" stroke="#ff9f5c" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="90" cy="17" r="8" fill="#f0b98a" />
      <path d="M79 16 Q79 4 92 4 Q103 5 103 14 L80 18 Z" fill="#e8f4f1" />
      <path d="M84 9 L98 7 M82 13 L101 10.5" stroke="#9333ea" strokeWidth="2" />
    </svg>
  );
}

export function Climber({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 90 130" className={`ac ac-climber ${className}`} style={style} aria-hidden="true">
      <path d="M43 74 Q46 100 40 130" fill="none" stroke="#ffd166" strokeWidth="2.4" />
      <path d="M44 72 L28 88 L34 110" fill="none" stroke="#1c3a55" strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 72 L66 78 L60 98" fill="none" stroke="#2a5677" strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 111 L40 112 M56 99 L66 99" stroke="#ffd166" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M38 40 Q48 34 57 42 L56 74 L39 74 Z" fill="#dc2626" />
      <path d="M38 40 Q42 37 46 37 L45 74 L39 74 Z" fill="#ff7b6b" opacity="0.7" />
      <path d="M37 70 H58" stroke="#ffd166" strokeWidth="4.4" />
      <circle cx="57" cy="77" r="4.6" fill="#e8f4f1" />
      <path d="M41 43 L26 34 L22 14" fill="none" stroke="#f0b98a" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round" />
      <g className="ac-reach" style={{ transformOrigin: '55px 43px' }}>
        <path d="M54 43 L68 30 L66 8" fill="none" stroke="#e5a874" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <circle cx="47" cy="28" r="8.4" fill="#6b3d22" />
      <path d="M38 27 Q39 16 48 16 Q57 17 56.5 27 L38 28 Z" fill="#0ea5e9" />
    </svg>
  );
}

export function Hiker({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 90 130" className={`ac ac-hiker ${className}`} style={style} aria-hidden="true">
      <g className="ac-step ac-step-b" style={{ transformOrigin: '42px 72px' }}>
        <path d="M42 72 L38 96 L28 118" fill="none" stroke="#12303f" strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M25 121 L37 121" stroke="#7a3f14" strokeWidth="7" strokeLinecap="round" />
      </g>
      <g className="ac-step" style={{ transformOrigin: '44px 72px' }}>
        <path d="M44 72 L55 94 L54 118" fill="none" stroke="#1f4c63" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M53 121 L65 121" stroke="#a8591d" strokeWidth="7" strokeLinecap="round" />
      </g>
      <path d="M35 40 Q46 33 55 42 L53 76 L36 76 Z" fill="#16a34a" />
      <path d="M49 38 Q56 41 55 48 L53 76 L47 76 Z" fill="#7ee2a0" opacity="0.45" />
      <path d="M38 37 Q22 35 18 48 L18 68 Q19 75 28 75 L38 74 Z" fill="#ea7a1a" />
      <path d="M19 55 H37 M22 40 Q28 46 37 45" fill="none" stroke="#8a4108" strokeWidth="2.4" />
      <rect x="17" y="28" width="22" height="9" rx="4.5" fill="#0ea5e9" />
      <g className="ac-pole" style={{ transformOrigin: '50px 46px' }}>
        <path d="M50 46 L60 60 L72 56" fill="none" stroke="#0f7a37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M73 50 L80 121" stroke="#e8f4f1" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="73.5" cy="56" r="4" fill="#f0b98a" />
      </g>
      <circle cx="49" cy="25" r="8.6" fill="#f0b98a" />
      <path d="M39 24 Q38 13 49 12 Q59 13 58.5 21 L65 23 L40 25 Z" fill="#dc2626" />
    </svg>
  );
}

// one fish, looking to the right
export function Fish({ className = '', style, a = '#ffc53d', b = '#ff8a2b', stripe = '#fff' }: P & { a?: string; b?: string; stripe?: string }) {
  const id = `ac-f${a.slice(1)}`;
  return (
    <svg viewBox="0 0 100 60" className={`ac ac-fish ${className}`} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <path className="ac-tail" style={{ transformOrigin: '30px 30px' }} d="M32 30 Q16 24 4 8 Q8 30 4 52 Q16 36 32 30 Z" fill={b} />
      <path d="M44 14 Q54 2 72 12 Z M48 47 Q56 58 66 49 Z" fill={b} />
      <path d="M24 30 Q44 8 68 11 Q90 15 96 31 Q88 46 66 50 Q44 52 24 30 Z" fill={`url(#${id})`} />
      <path d="M74 12.5 Q66 30 73 49 M52 13.5 Q46 30 51 48" fill="none" stroke={stripe} strokeWidth="5" opacity="0.85" />
      <path d="M62 32 Q50 34 48 42 Q60 44 66 38 Z" fill={b} opacity="0.9" />
      <circle cx="84" cy="27" r="4.6" fill="#fff" />
      <circle cx="85.2" cy="27" r="2.6" fill="#0b1f33" />
    </svg>
  );
}
