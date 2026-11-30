// Decorative floating soap bubbles (deterministic, so no hydration mismatch).
const BUBBLES = [
  { l: 6, s: 22, d: 11, dl: 0 }, { l: 18, s: 12, d: 9, dl: 3 }, { l: 30, s: 30, d: 14, dl: 6 },
  { l: 47, s: 14, d: 10, dl: 1.5 }, { l: 61, s: 26, d: 13, dl: 4.5 }, { l: 74, s: 10, d: 8, dl: 2 },
  { l: 85, s: 34, d: 16, dl: 7 }, { l: 93, s: 16, d: 12, dl: 0.5 }, { l: 38, s: 8, d: 7, dl: 5 },
];

export function Bubbles({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="bubble"
          style={{ left: `${b.l}%`, bottom: -40, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `${b.dl}s` }}
        />
      ))}
    </div>
  );
}

/** Foam band for the bottom of screens. */
export function Foam({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 60" preserveAspectRatio="none" className={`pointer-events-none block ${className || "w-full"}`}>
      <defs>
        <linearGradient id="foamG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#bfe3ff" />
        </linearGradient>
      </defs>
      <path
        d="M0 38 C 20 18, 40 18, 55 32 C 65 14, 95 10, 110 30 C 125 16, 150 16, 160 34 C 175 12, 210 10, 222 30 C 238 16, 262 18, 270 34 C 285 14, 318 12, 330 32 C 342 18, 368 16, 380 30 C 388 22, 396 24, 400 28 L 400 60 L 0 60 Z"
        fill="url(#foamG)"
        opacity="0.95"
      />
      {[[30, 26, 6], [88, 20, 4], [140, 24, 7], [205, 18, 5], [250, 26, 4], [310, 20, 6], [365, 22, 4]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e6f4ff" stroke="#9fd3ff" strokeWidth="1" opacity="0.9" />
      ))}
    </svg>
  );
}
