import { Kayak } from '@/components/landing/Actors';

// The picture behind "Run a dive school or an outdoor shop?": a small shop on a jetty by the lake
export default function ShopScene() {
  return (
    <div className="lp-shop" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/world-paddling.webp" alt="" loading="lazy" decoding="async" width={1200} height={1000} />
      <svg viewBox="0 0 600 420" className="lp-shop-house">
        <defs>
          <linearGradient id="sh-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2f7f86" />
            <stop offset="1" stopColor="#1b5760" />
          </linearGradient>
          <linearGradient id="sh-roof" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff9d4d" />
            <stop offset="1" stopColor="#cf5310" />
          </linearGradient>
          <linearGradient id="sh-win" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3c4" />
            <stop offset="1" stopColor="#ffc766" />
          </linearGradient>
          <linearGradient id="sh-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c99763" />
            <stop offset="1" stopColor="#7b5231" />
          </linearGradient>
        </defs>
        {/* posts and their mirror image */}
        {[96, 196, 304, 412, 512].map((x) => (
          <g key={x}>
            <rect x={x - 6} y="326" width="12" height="46" fill="#5a3a22" />
            <rect x={x - 5} y="372" width="10" height="34" fill="#143f45" opacity="0.45" />
          </g>
        ))}
        <path d="M60 372 H560" stroke="#dff7ee" strokeWidth="2" opacity="0.55" strokeDasharray="46 22 18 30" />
        {/* house */}
        <rect x="150" y="176" width="270" height="140" fill="url(#sh-wall)" />
        <path d="M150 196 H420 M150 216 H420 M150 236 H420 M150 256 H420 M150 276 H420 M150 296 H420" stroke="#0e3e46" strokeOpacity="0.35" strokeWidth="1.6" />
        <path d="M126 182 L186 92 H392 L446 182 Z" fill="url(#sh-roof)" />
        <path d="M126 182 H446" stroke="#8d3607" strokeWidth="7" strokeLinecap="round" />
        <path d="M168 154 H419 M176 126 H410" stroke="#8d3607" strokeOpacity="0.35" strokeWidth="2" />
        {/* the sign */}
        <rect x="212" y="112" width="142" height="44" rx="10" fill="#0b2a3c" stroke="#ffe0b0" strokeWidth="3" />
        <text x="283" y="142" textAnchor="middle" fontSize="23" fontWeight="800" fill="#fff3d6" fontFamily="var(--font-lp), sans-serif">
          DIVE SHOP
        </text>
        {/* windows, door */}
        <rect x="172" y="206" width="92" height="66" rx="5" fill="url(#sh-win)" stroke="#f2e2c0" strokeWidth="5" />
        <path d="M218 206 V272 M172 239 H264" stroke="#f2e2c0" strokeWidth="4" />
        <rect x="290" y="204" width="54" height="112" rx="5" fill="#0e3a44" stroke="#f2e2c0" strokeWidth="5" />
        <rect x="299" y="214" width="36" height="44" rx="3" fill="url(#sh-win)" />
        <circle cx="334" cy="270" r="3.4" fill="#ffd166" />
        <rect x="364" y="212" width="40" height="46" rx="4" fill="url(#sh-win)" stroke="#f2e2c0" strokeWidth="4" />
        {/* wetsuits on a line */}
        <path d="M430 206 V312 M536 206 V312 M430 212 Q483 222 536 212" fill="none" stroke="#6b4427" strokeWidth="5" strokeLinecap="round" />
        {[456, 486, 514].map((x, i) => (
          <path
            key={x}
            className="ac-wave"
            style={{ transformOrigin: `${x}px 218px`, animationDelay: `${-i * 0.5}s` }}
            d={`M${x - 8} 218 L${x - 15} 246 L${x - 9} 248 L${x - 7} 240 L${x - 9} 288 L${x - 2} 288 L${x} 262 L${x + 2} 288 L${x + 9} 288 L${x + 7} 240 L${x + 9} 248 L${x + 15} 246 L${x + 8} 218 Z`}
            fill={['#12334a', '#0ea5e9', '#1d2b3c'][i]}
            stroke="#07202e"
            strokeWidth="1.6"
          />
        ))}
        {/* tanks and a board */}
        {[92, 112, 132].map((x, i) => (
          <g key={x}>
            <rect x={x - 8} y="262" width="16" height="54" rx="7" fill={['#ffc53d', '#e8f4f1', '#ffc53d'][i]} stroke="#4a3204" strokeOpacity="0.4" />
            <rect x={x - 3.4} y="253" width="7" height="10" rx="2" fill="#22333f" />
          </g>
        ))}
        {/* jetty */}
        <rect x="46" y="314" width="512" height="17" rx="4" fill="url(#sh-deck)" />
        <path d="M80 315 V330 M120 315 V330 M160 315 V330 M200 315 V330 M240 315 V330 M280 315 V330 M320 315 V330 M360 315 V330 M400 315 V330 M440 315 V330 M480 315 V330 M520 315 V330" stroke="#5a3a22" strokeWidth="1.6" />
        {/* flag */}
        <path d="M70 314 V196" stroke="#e8f4f1" strokeWidth="4" strokeLinecap="round" />
        <g className="ac-wave" style={{ transformOrigin: '70px 212px' }}>
          <path d="M71 198 H122 V230 H71 Z" fill="#dc2626" />
          <path d="M71 198 H82 L122 224 V230 H111 L71 204 Z" fill="#fff" />
        </g>
      </svg>
      <span className="lp-shop-kayak">
        <Kayak />
      </span>
    </div>
  );
}
