// WaschEngel Memory Match art: the cards show photos of the WaschEngel team;
// the small menu icons are hand-drawn SVG.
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

/** Team photo for a Memory card (square crops, ~10 KB each). */
export function memoryPhoto(item: MemoryItem) {
  return `/memory/team-${item.replace("team", "")}.webp`;
}

export function MemoryItemArt({ item, className = "" }: { item: MemoryItem; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={memoryPhoto(item)} alt="" draggable={false} loading="eager" decoding="async" className={`select-none object-cover ${className}`} />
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
