// WaschEngel Memory Match art: original hand-drawn SVG sports cars (no
// brands, no photos, no downloads) plus the small menu icons.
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

// ---------------------------------------------------------------- sports cars
// Eight original, unbranded sports cars (side view), one per Memory pair.
// Each has its own colour and silhouette so pairs are easy to tell apart.

function W({ x, r = 6.2, rim = "#c9d1db" }: { x: number; r?: number; rim?: string }) {
  return (
    <g>
      <circle cx={x} cy={44} r={r} fill="#202026" stroke={O} strokeWidth={SW} />
      <circle cx={x} cy={44} r={r * 0.48} fill={rim} stroke={O} strokeWidth="1.2" />
      <circle cx={x} cy={44} r={r * 0.14} fill={O} />
    </g>
  );
}
const GLASS = "#9fe3ff";
const shine = (d: string) => <path d={d} stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.85" />;

function RedWedge() {
  return (
    <g strokeLinejoin="round">
      <path d="M3 41 L5 35 Q9 31 21 29 L29 23 Q33 21 39 22 L50 28 Q59 29 61 34 L61 40 Q61 43 58 43 L6 43 Q3 43 3 41 Z" fill="#e11d2e" stroke={O} strokeWidth={SW} />
      <path d="M27 28 L31 24.5 Q34 23 38 23.5 L46 28 Z" fill={GLASS} stroke={O} strokeWidth="1.8" />
      <path d="M10 36 H54" stroke="#9b0f1c" strokeWidth="1.6" />
      <path d="M55 31 l4 1.5" stroke="#fff6b0" strokeWidth="2.4" strokeLinecap="round" />
      {shine("M12 33 Q18 31 24 31")}
      <W x={16} /> <W x={50} />
    </g>
  );
}

function YellowGT() {
  return (
    <g strokeLinejoin="round">
      <path d="M4 41 L5 34 Q8 30 18 29 L26 21 Q29 19 34 19 L42 19 Q48 20 53 28 Q60 29 61 35 L61 40 Q61 43 58 43 L7 43 Q4 43 4 41 Z" fill="#ffd500" stroke={O} strokeWidth={SW} />
      <path d="M24 28 L29 22.5 Q31 21 34 21 L34 28 Z M37 21 L41 21 Q45 21.5 49 28 L37 28 Z" fill={GLASS} stroke={O} strokeWidth="1.8" />
      <path d="M8 31 L22 30 M8 33.5 L22 32.5" stroke={O} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4" y="34" width="4" height="2.5" rx="1" fill="#e11d2e" stroke={O} strokeWidth="1" />
      {shine("M40 31 H52")}
      <W x={17} /> <W x={49} />
    </g>
  );
}

function BlueRally() {
  return (
    <g strokeLinejoin="round">
      <path d="M5 40 L6 32 Q8 29 15 28 L22 19 Q24 17 28 17 L42 17 Q45 17 47 20 L52 27 Q59 28 60 33 L60 40 Q60 43 57 43 L8 43 Q5 43 5 40 Z" fill="#1e6fd9" stroke={O} strokeWidth={SW} />
      <path d="M8 18 L20 18 L20 15 L8 16 Z" fill="#ffd500" stroke={O} strokeWidth="1.6" />
      <path d="M21 27 L25 20 Q26 19 28 19 L33 19 L33 27 Z M36 19 L41 19 Q43 19 44 21 L48 27 L36 27 Z" fill={GLASS} stroke={O} strokeWidth="1.8" />
      <circle cx="33" cy="35" r="5.4" fill="#fff" stroke={O} strokeWidth="1.6" />
      <text x="33" y="38.2" textAnchor="middle" fontSize="8.5" fontWeight="800" fill={O} fontFamily="ui-rounded, system-ui, sans-serif">7</text>
      <rect x="45" y="15" width="7" height="2.6" rx="1.2" fill="#fff6b0" stroke={O} strokeWidth="1.2" />
      <W x={17} rim="#ffd500" /> <W x={48} rim="#ffd500" />
    </g>
  );
}

function GreenRoadster() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M4 41 L5 34 Q7 30 14 30 L24 30 L27 27 L44 27 Q48 27 50 29 L56 30 Q61 31 61 36 L61 40 Q61 43 58 43 L7 43 Q4 43 4 41 Z" fill="#16a34a" stroke={O} strokeWidth={SW} />
      <path d="M33 27 L36 19" stroke={O} strokeWidth="2.4" />
      <path d="M36 19 L38 27" stroke={GLASS} strokeWidth="2.4" />
      <circle cx="29" cy="22" r="4.2" fill="#ffd500" stroke={O} strokeWidth="1.8" />
      <path d="M26 21.5 h6" stroke={O} strokeWidth="1.4" />
      <path d="M14 30 L20 27" stroke={O} strokeWidth="2" />
      {shine("M42 33 H55")}
      <W x={16} rim="#e8edf3" /> <W x={50} rim="#e8edf3" />
    </g>
  );
}

function OrangeMuscle() {
  return (
    <g strokeLinejoin="round">
      <path d="M3 40 L3 33 Q3 30 8 30 L19 29 L24 21 Q25 19 28 19 L41 19 Q44 19 46 22 L50 29 L58 30 Q62 30 62 34 L62 40 Q62 43 59 43 L6 43 Q3 43 3 40 Z" fill="#f97316" stroke={O} strokeWidth={SW} />
      <path d="M23 28 L26 22 Q27 21 29 21 L34 21 L34 28 Z M37 21 L41 21 Q43 21 44 23 L47 28 L37 28 Z" fill={GLASS} stroke={O} strokeWidth="1.8" />
      <path d="M3 31.5 H62 M3 34 H62" stroke="#fff" strokeWidth="1.6" />
      <rect x="50" y="26.5" width="6" height="3" rx="1" fill="#17171b" />
      <W x={16} r={6.8} /> <W x={49} r={6.8} />
    </g>
  );
}

function PurpleHyper() {
  return (
    <g strokeLinejoin="round">
      <path d="M4 22 L14 22 L14 26" fill="none" stroke={O} strokeWidth="2.4" />
      <rect x="3" y="19.5" width="13" height="3.4" rx="1.4" fill="#7c3aed" stroke={O} strokeWidth="1.8" />
      <path d="M3 41 L4 33 Q7 29 18 28 L28 23 Q33 21.5 38 22.5 L54 30 Q61 31 62 36 L62 40 Q62 43 59 43 L6 43 Q3 43 3 41 Z" fill="#8b5cf6" stroke={O} strokeWidth={SW} />
      <path d="M27 27.5 L30 24.5 Q34 23 37.5 23.8 L47 28 Z" fill="#c4b5fd" stroke={O} strokeWidth="1.8" />
      <path d="M20 34 L30 31 L40 34" fill="none" stroke="#4c1d95" strokeWidth="1.8" />
      <path d="M56 33 l5 1" stroke="#a5f3fc" strokeWidth="2.4" strokeLinecap="round" />
      <W x={16} rim="#a78bfa" /> <W x={51} rim="#a78bfa" />
    </g>
  );
}

function FormulaCar() {
  return (
    <g strokeLinejoin="round">
      <rect x="2" y="25" width="10" height="4" rx="1" fill="#e11d2e" stroke={O} strokeWidth="1.8" />
      <path d="M7 29 V36" stroke={O} strokeWidth="2" />
      <path d="M6 40 L8 35 Q12 33 22 33 L30 30 Q34 28 38 30 L52 35 L62 37 Q63 40 60 41 L8 41 Q6 41 6 40 Z" fill="#f4f6f9" stroke={O} strokeWidth={SW} />
      <circle cx="34" cy="27.5" r="3.6" fill="#22d3ee" stroke={O} strokeWidth="1.6" />
      <path d="M22 36 H48" stroke="#e11d2e" strokeWidth="2.4" />
      <rect x="54" y="39" width="9" height="3" rx="1" fill="#e11d2e" stroke={O} strokeWidth="1.6" />
      <W x={14} r={6.8} rim="#e11d2e" /> <W x={47} r={6.4} rim="#e11d2e" />
    </g>
  );
}

function SilverElectric() {
  return (
    <g strokeLinejoin="round">
      <path d="M4 41 L5 35 Q8 31 17 30 L25 22 Q29 19.5 35 19.5 Q44 20 52 28 Q60 29.5 61 35 L61 40 Q61 43 58 43 L7 43 Q4 43 4 41 Z" fill="#cbd5e1" stroke={O} strokeWidth={SW} />
      <path d="M23 29 L28 23.5 Q31 21.5 35 21.5 Q42 22 48 29 Z" fill="#334155" stroke={O} strokeWidth="1.8" />
      <path d="M33 22 V29" stroke="#cbd5e1" strokeWidth="1.6" />
      <path d="M9 34 H56" stroke="#22d3ee" strokeWidth="1.8" />
      {shine("M27 25.5 Q30 23.5 33 23.4")}
      <W x={16} rim="#22d3ee" /> <W x={50} rim="#22d3ee" />
    </g>
  );
}

const CARS: Record<MemoryItem, () => React.ReactElement> = {
  red: RedWedge,
  yellow: YellowGT,
  blue: BlueRally,
  green: GreenRoadster,
  orange: OrangeMuscle,
  purple: PurpleHyper,
  formula: FormulaCar,
  silver: SilverElectric,
};

/** Card background per car, so pairs are easy to tell apart. */
export const MEMORY_TINT: Record<MemoryItem, string> = {
  red: "from-[#ffe4e6] to-[#fca5a5]",
  yellow: "from-[#fffbe0] to-[#fde68a]",
  blue: "from-[#e0efff] to-[#93c5fd]",
  green: "from-[#e3fbe9] to-[#86efac]",
  orange: "from-[#fff1e0] to-[#fdba74]",
  purple: "from-[#f3e8ff] to-[#c4b5fd]",
  formula: "from-[#f1f5f9] to-[#cbd5e1]",
  silver: "from-[#dff9fd] to-[#67e8f9]",
};

export function MemoryItemArt({ item, className = "" }: { item: MemoryItem; className?: string }) {
  const Art = CARS[item];
  return (
    <svg viewBox="0 6 64 50" className={className} aria-hidden>
      <ellipse cx="32" cy="50.5" rx="28" ry="2.6" fill="#000" opacity="0.15" />
      <path d="M0 50.5 H64" stroke="#0a0a0b" strokeOpacity="0.12" strokeWidth="1" />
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
