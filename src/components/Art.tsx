// Hand-made SVG illustrations (lightweight, no image downloads).

export function SnakeIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <defs>
        <linearGradient id="hose" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe45c" />
          <stop offset="1" stopColor="#f2a900" />
        </linearGradient>
      </defs>
      <path d="M18 66 C 6 58, 12 44, 28 44 L 46 44 C 62 44, 64 26, 50 24 L 40 24" fill="none" stroke="#a87300" strokeWidth="15" strokeLinecap="round" />
      <path d="M18 66 C 6 58, 12 44, 28 44 L 46 44 C 62 44, 64 26, 50 24 L 40 24" fill="none" stroke="url(#hose)" strokeWidth="11" strokeLinecap="round" />
      <rect x="22" y="16" width="20" height="16" rx="6" fill="#ffd500" stroke="#a87300" strokeWidth="2" />
      <rect x="14" y="20" width="10" height="8" rx="2" fill="#c9d1db" stroke="#6b7280" strokeWidth="1.5" />
      <circle cx="34" cy="21" r="2.6" fill="#111" />
      <circle cx="35" cy="20" r="0.9" fill="#fff" />
      <circle cx="9" cy="16" r="4" fill="#bfe6ff" opacity="0.9" />
      <circle cx="5" cy="25" r="2.5" fill="#e0f3ff" />
      <circle cx="66" cy="62" r="7" fill="url(#bub)" />
      <defs>
        <radialGradient id="bub" cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.4" stopColor="#7cc4ff" />
          <stop offset="1" stopColor="#7a5cff" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function BubbleIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <defs>
        <radialGradient id="b1" cx="0.32" cy="0.28">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.25" stopColor="#c8f1ff" />
          <stop offset="0.6" stopColor="#3aa2ff" />
          <stop offset="1" stopColor="#6b3cff" />
        </radialGradient>
        <radialGradient id="b2" cx="0.32" cy="0.28">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.3" stopColor="#d6ffe9" />
          <stop offset="0.7" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#f472b6" />
        </radialGradient>
        <radialGradient id="b3" cx="0.32" cy="0.28">
          <stop offset="0" stopColor="#fff8c4" />
          <stop offset="0.5" stopColor="#ffd500" />
          <stop offset="1" stopColor="#e09400" />
        </radialGradient>
      </defs>
      <circle cx="46" cy="30" r="22" fill="url(#b1)" opacity="0.95" />
      <circle cx="22" cy="56" r="16" fill="url(#b2)" opacity="0.95" />
      <circle cx="58" cy="64" r="10" fill="url(#b3)" />
      <path d="M55 60l3-6 3 6-6-3h6z" fill="#fff" opacity="0.9" />
      <ellipse cx="39" cy="20" rx="6" ry="3.5" fill="#fff" opacity="0.8" transform="rotate(-30 39 20)" />
      <ellipse cx="17" cy="49" rx="4" ry="2.4" fill="#fff" opacity="0.8" transform="rotate(-30 17 49)" />
    </svg>
  );
}

export function SpongeIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <defs>
        <linearGradient id="sp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe34d" />
          <stop offset="1" stopColor="#f0a500" />
        </linearGradient>
      </defs>
      <rect x="10" y="30" width="56" height="34" rx="10" fill="url(#sp)" stroke="#a87300" strokeWidth="2.5" transform="rotate(-10 38 47)" />
      {[[22, 44], [34, 40], [48, 38], [26, 55], [42, 52], [55, 50]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.6} fill="#c98a00" opacity="0.7" />
      ))}
      {[[16, 28, 8], [30, 22, 10], [46, 24, 9], [60, 30, 7], [66, 22, 5]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#f4fbff" stroke="#9fd3ff" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

export function TrophyIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm0 4H6v1a2 2 0 0 0 1 1.7V7zm10 0v2.7A2 2 0 0 0 18 8V7h-1z" />
      <rect x="6" y="20" width="12" height="2" rx="1" />
    </svg>
  );
}

/** Hero: yellow car in foam, homage to the showcase artwork. */
export function HeroCar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 170" className={className} aria-hidden>
      <defs>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff07a" />
          <stop offset="0.45" stopColor="#ffd500" />
          <stop offset="1" stopColor="#d99a00" />
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3f4a" />
          <stop offset="0.5" stopColor="#11141a" />
          <stop offset="1" stopColor="#2a2f3a" />
        </linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd500" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffd500" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hb" cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#8fd0ff" />
          <stop offset="1" stopColor="#7a5cff" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="110" rx="150" ry="60" fill="url(#glow)" />
      {/* body */}
      <path d="M30 112 C 30 96, 44 88, 70 84 L 104 58 C 116 49, 132 46, 160 46 L 196 46 C 220 46, 236 52, 252 66 L 270 82 C 292 86, 302 94, 302 110 L 302 124 L 30 124 Z" fill="url(#body)" stroke="#7a5600" strokeWidth="2" />
      <path d="M112 62 C 122 54, 136 52, 160 52 L 172 52 L 172 82 L 84 84 Z" fill="url(#glass)" />
      <path d="M180 52 L 196 52 C 216 52, 230 58, 244 70 L 256 82 L 180 82 Z" fill="url(#glass)" />
      <path d="M118 60 L 140 56 L 108 80 L 96 82 Z" fill="#fff" opacity="0.18" />
      <path d="M44 100 L 84 98" stroke="#fff6b0" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <path d="M176 84 L 176 118" stroke="#a87300" strokeWidth="1.5" opacity="0.6" />
      <rect x="200" y="94" width="16" height="4" rx="2" fill="#7a5600" />
      <path d="M284 94 C 292 94, 298 98, 300 104 L 284 104 Z" fill="#fff9d6" />
      <path d="M32 100 C 36 96, 42 94, 48 94 L 46 104 L 32 104 Z" fill="#ff8a3d" />
      {/* wheels */}
      {[86, 246].map((x) => (
        <g key={x}>
          <circle cx={x} cy="124" r="22" fill="#111" />
          <circle cx={x} cy="124" r="13" fill="#3b3f47" stroke="#9aa1ab" strokeWidth="2" />
          <circle cx={x} cy="124" r="4" fill="#cfd5dc" />
        </g>
      ))}
      {/* foam */}
      <path d="M0 150 C 14 128, 40 130, 52 142 C 60 126, 90 124, 102 140 C 118 124, 146 126, 152 142 C 168 122, 200 124, 210 142 C 222 126, 250 124, 262 140 C 274 126, 306 128, 320 146 L 320 170 L 0 170 Z" fill="#f4fbff" />
      {[[24, 136, 7], [70, 132, 6], [128, 134, 8], [186, 130, 7], [236, 133, 6], [296, 136, 7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" stroke="#b9e1ff" strokeWidth="1.2" />
      ))}
      <circle cx="28" cy="40" r="10" fill="url(#hb)" opacity="0.9" />
      <circle cx="292" cy="34" r="8" fill="url(#hb)" opacity="0.9" />
      <circle cx="270" cy="16" r="5" fill="url(#hb)" opacity="0.8" />
    </svg>
  );
}
