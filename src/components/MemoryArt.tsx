// Original card illustrations for WaschEngel Memory Match (hand-drawn SVG,
// no downloads, no licensing questions). One consistent style: bold dark
// outline, flat colours, a white highlight.
import type { MemoryItem } from "@/games/memoryEngine";

const O = "#17171b"; // outline
const SW = 2.6;

function Car() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M8 40 L10 32 Q12 28 17 27 L22 19 Q24 16 28 16 L40 16 Q44 16 46 19 L51 27 Q57 28 58 33 L58 40 Q58 43 55 43 L11 43 Q8 43 8 40 Z" fill="#ffd500" stroke={O} strokeWidth={SW} />
      <path d="M24 20 L21 27 L31 27 L31 19 L27 19 Q25 19 24 20 Z" fill="#8fe3ff" stroke={O} strokeWidth="2" />
      <path d="M35 19 L35 27 L46 27 L43 21 Q42 19 40 19 Z" fill="#8fe3ff" stroke={O} strokeWidth="2" />
      <path d="M25 22 l3 -1" stroke="#fff" strokeWidth="2" />
      <path d="M33 30 h4" stroke={O} strokeWidth="2" />
      <rect x="53" y="31" width="4" height="3" rx="1" fill="#fff6b0" stroke={O} strokeWidth="1.5" />
      <circle cx="19" cy="43" r="6.5" fill="#2a2a30" stroke={O} strokeWidth={SW} />
      <circle cx="19" cy="43" r="2.6" fill="#c9d1db" />
      <circle cx="47" cy="43" r="6.5" fill="#2a2a30" stroke={O} strokeWidth={SW} />
      <circle cx="47" cy="43" r="2.6" fill="#c9d1db" />
      <circle cx="10" cy="14" r="4" fill="#dff4ff" stroke="#7cc4ff" strokeWidth="1.2" />
      <circle cx="56" cy="12" r="2.6" fill="#dff4ff" stroke="#7cc4ff" strokeWidth="1" />
    </g>
  );
}

function Sponge() {
  return (
    <g strokeLinejoin="round">
      <rect x="11" y="27" width="42" height="22" rx="6" fill="#ffc21a" stroke={O} strokeWidth={SW} />
      <path d="M13 27 Q13 20 20 20 L44 20 Q51 20 51 27 Z" fill="#2fbf71" stroke={O} strokeWidth={SW} />
      {[
        [18, 34, 2.2],
        [27, 40, 1.8],
        [35, 33, 2.4],
        [44, 41, 2],
        [22, 44, 1.4],
        [46, 32, 1.4],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#d98c00" />
      ))}
      <path d="M15 31 q0 -2 3 -2" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="49" cy="13" r="5" fill="#e6f7ff" stroke="#7cc4ff" strokeWidth="1.4" />
      <circle cx="57" cy="20" r="3" fill="#e6f7ff" stroke="#7cc4ff" strokeWidth="1.2" />
      <circle cx="47.5" cy="11.5" r="1.3" fill="#fff" />
    </g>
  );
}

function Spray() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M22 26 L40 26 L42 54 Q42 57 39 57 L23 57 Q20 57 20 54 Z" fill="#2f9bff" stroke={O} strokeWidth={SW} />
      <rect x="23" y="36" width="16" height="11" rx="2" fill="#fff" stroke={O} strokeWidth="1.8" />
      <path d="M27 40 h8 M27 43 h5" stroke="#2f9bff" strokeWidth="1.8" />
      <rect x="25" y="20" width="12" height="6" rx="1.5" fill="#e8edf3" stroke={O} strokeWidth={SW} />
      <path d="M24 20 L24 13 Q24 9 28 9 L42 9 L42 15 L33 15 L33 20 Z" fill="#f4f6f9" stroke={O} strokeWidth={SW} />
      <path d="M29 15 Q27 21 30 24" stroke={O} strokeWidth="2" fill="none" />
      <rect x="42" y="10" width="4" height="4" rx="1" fill="#ffd500" stroke={O} strokeWidth="1.6" />
      {[
        [51, 9],
        [54, 13],
        [50, 15],
        [56, 7],
        [57, 17],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 1.4 : 1.9} fill="#8fe3ff" />
      ))}
      <path d="M24 30 v6" stroke="#fff" strokeWidth="2" opacity="0.8" />
    </g>
  );
}

function Cloth() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M10 20 Q20 15 32 19 Q44 23 54 18 L54 46 Q44 51 32 47 Q20 43 10 48 Z" fill="#22d3ee" stroke={O} strokeWidth={SW} />
      <path d="M54 18 L54 34 Q46 34 42 26 Q48 22 54 18 Z" fill="#0ea5c6" stroke={O} strokeWidth="2" />
      {[24, 30, 36, 42].map((y, i) => (
        <path key={i} d={`M14 ${y + 1} Q22 ${y - 3} 32 ${y + 1} Q38 ${y + 3} 44 ${y + 1}`} stroke="#0b8aa6" strokeWidth="1.4" fill="none" opacity="0.7" />
      ))}
      <path d="M14 24 Q18 21 23 21" stroke="#fff" strokeWidth="2" fill="none" />
      <path d="M44 8 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" fill="#ffd500" />
      <path d="M14 54 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1z" fill="#fff" />
    </g>
  );
}

function Wheel() {
  return (
    <g>
      <circle cx="32" cy="32" r="24" fill="#26262c" stroke={O} strokeWidth={SW} />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#3b3b44" strokeWidth="3" strokeDasharray="3 3.3" />
      <circle cx="32" cy="32" r="15" fill="#d5dbe3" stroke={O} strokeWidth="2.2" />
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d="M32 32 L29 19.5 Q32 18 35 19.5 Z" fill="#9aa4b2" stroke={O} strokeWidth="1.2" transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="4.5" fill="#ffd500" stroke={O} strokeWidth="2" />
      <path d="M21 24 Q24 19 29 18" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.9" />
    </g>
  );
}

function BubblesArt() {
  const bubble = (cx: number, cy: number, r: number, rim: string) => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={r} fill="#e9f7ff" fillOpacity="0.55" stroke={rim} strokeWidth="2.4" />
      <path d={`M${cx - r * 0.55} ${cy - r * 0.2} A ${r * 0.6} ${r * 0.6} 0 0 1 ${cx - r * 0.1} ${cy - r * 0.6}`} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx={cx + r * 0.35} cy={cy + r * 0.4} r={r * 0.12} fill="#fff" opacity="0.8" />
    </g>
  );
  return (
    <g>
      {bubble(26, 30, 15, "#a855f7")}
      {bubble(45, 21, 10, "#2f9bff")}
      {bubble(44, 44, 8.5, "#ec4899")}
      {bubble(16, 52, 5, "#22d3ee")}
      <circle cx="54" cy="52" r="3" fill="#ffd500" />
    </g>
  );
}

function Bucket() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 24 Q32 4 50 24" stroke={O} strokeWidth="3" fill="none" />
      <path d="M12 24 L52 24 L47 54 Q46 57 43 57 L21 57 Q18 57 17 54 Z" fill="#ffd500" stroke={O} strokeWidth={SW} />
      <ellipse cx="32" cy="24" rx="20" ry="5" fill="#2f9bff" stroke={O} strokeWidth={SW} />
      <path d="M22 24 q4 -2 8 0 q4 2 8 0" stroke="#bfe6ff" strokeWidth="1.8" fill="none" />
      <path d="M16 34 L48 34" stroke={O} strokeWidth="2" opacity="0.35" />
      <path d="M19 30 L21 50" stroke="#fff" strokeWidth="2.4" opacity="0.7" />
      <path d="M36 16 q2 -6 5 -8" stroke="#2f9bff" strokeWidth="2" fill="none" />
      <circle cx="43" cy="7" r="2.4" fill="#8fe3ff" />
      <circle cx="27" cy="12" r="1.8" fill="#8fe3ff" />
    </g>
  );
}

function Vacuum() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M40 30 Q54 26 54 12 L54 8" stroke={O} strokeWidth="6" fill="none" />
      <path d="M40 30 Q54 26 54 12 L54 8" stroke="#6b7280" strokeWidth="3.4" fill="none" strokeDasharray="2.5 2" />
      <rect x="49" y="4" width="10" height="6" rx="2" fill="#2a2a30" stroke={O} strokeWidth="2" />
      <path d="M10 46 Q10 30 26 28 L36 28 Q46 29 46 40 L46 46 Q46 50 42 50 L14 50 Q10 50 10 46 Z" fill="#2fbf71" stroke={O} strokeWidth={SW} />
      <path d="M14 38 Q16 32 24 31" stroke="#fff" strokeWidth="2.2" fill="none" />
      <rect x="22" y="36" width="16" height="7" rx="3.5" fill="#17171b" />
      <circle cx="26" cy="39.5" r="1.4" fill="#ffd500" />
      <circle cx="16" cy="52" r="5" fill="#2a2a30" stroke={O} strokeWidth="2.2" />
      <circle cx="16" cy="52" r="1.8" fill="#c9d1db" />
      <circle cx="41" cy="52" r="5" fill="#2a2a30" stroke={O} strokeWidth="2.2" />
      <circle cx="41" cy="52" r="1.8" fill="#c9d1db" />
      <path d="M50 18 h6 M51 22 h4" stroke="#9aa4b2" strokeWidth="1.5" opacity="0.8" />
    </g>
  );
}

const ART: Record<MemoryItem, () => React.ReactElement> = {
  car: Car,
  sponge: Sponge,
  spray: Spray,
  cloth: Cloth,
  wheel: Wheel,
  bubbles: BubblesArt,
  bucket: Bucket,
  vacuum: Vacuum,
};

/** Background tint per card face, so pairs are easy to tell apart. */
export const MEMORY_TINT: Record<MemoryItem, string> = {
  car: "from-[#fff7cc] to-[#ffe066]",
  sponge: "from-[#fff1d6] to-[#ffc96b]",
  spray: "from-[#e3f1ff] to-[#9fd0ff]",
  cloth: "from-[#dcfbff] to-[#8be9f7]",
  wheel: "from-[#f1f3f6] to-[#c8ced8]",
  bubbles: "from-[#f6e8ff] to-[#d9b8ff]",
  bucket: "from-[#e6f7ff] to-[#a5dcff]",
  vacuum: "from-[#e4fbee] to-[#9fe6bf]",
};

export function MemoryItemArt({ item, className = "" }: { item: MemoryItem; className?: string }) {
  const Art = ART[item];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <Art />
    </svg>
  );
}

/** Small 2x2 card illustration for the game menu. */
export function MemoryIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <g transform="rotate(-8 24 30)">
        <rect x="8" y="12" width="30" height="38" rx="6" fill="#141416" stroke="#ffd500" strokeWidth="2.5" />
        <path d="M23 24 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2z" fill="#ffd500" />
        <circle cx="15" cy="44" r="2" fill="#ffd500" opacity="0.6" />
      </g>
      <g transform="rotate(7 56 44)">
        <rect x="38" y="22" width="32" height="42" rx="6" fill="#fff7cc" stroke="#17171b" strokeWidth="2.5" />
        <svg x="38" y="27" width="32" height="32" viewBox="0 0 64 64">
          <Car />
        </svg>
      </g>
      <circle cx="66" cy="12" r="5" fill="#e6f7ff" stroke="#7cc4ff" strokeWidth="1.4" />
      <circle cx="12" cy="66" r="3.5" fill="#e6f7ff" stroke="#7cc4ff" strokeWidth="1.2" />
    </svg>
  );
}

/** Mini Sudoku board for the game menu. */
export function SudokuIcon({ className = "" }: { className?: string }) {
  const cells = [5, 0, 3, 0, 7, 0, 9, 0, 1];
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <rect x="10" y="10" width="60" height="60" rx="8" fill="#f8fafc" stroke="#ffd500" strokeWidth="3" />
      {[30, 50].map((p) => (
        <g key={p}>
          <path d={`M${p} 12 V68`} stroke="#17171b" strokeWidth="2" />
          <path d={`M12 ${p} H68`} stroke="#17171b" strokeWidth="2" />
        </g>
      ))}
      <rect x="31" y="31" width="18" height="18" fill="#ffd500" opacity="0.85" />
      {cells.map((v, i) =>
        v ? (
          <text key={i} x={20 + (i % 3) * 20} y={26 + Math.floor(i / 3) * 20} textAnchor="middle" fontSize="13" fontWeight="700" fill={i === 4 ? "#17171b" : "#1e6fd9"} fontFamily="ui-rounded, system-ui, sans-serif">
            {v}
          </text>
        ) : null,
      )}
      <circle cx="68" cy="12" r="6" fill="#e6f7ff" stroke="#7cc4ff" strokeWidth="1.4" fillOpacity="0.9" />
      <circle cx="66" cy="10" r="1.6" fill="#fff" />
    </svg>
  );
}
