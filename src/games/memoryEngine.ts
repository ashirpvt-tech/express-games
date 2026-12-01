// WaschEngel Memory Match: layout, move replay and scoring. Shared by the
// browser and the server (the server replays the player's taps against the
// layout it derived from the session id and computes the score itself).
import { hashSeed, seededRandom, shuffleInPlace } from "../lib/seededRandom";

// The eight WaschEngel team photos (public/memory/team-N.webp), one pair each.
export const MEMORY_ITEMS = ["team1", "team2", "team3", "team4", "team5", "team6", "team7", "team8"] as const;
export type MemoryItem = (typeof MEMORY_ITEMS)[number];

export const MEMORY_CARDS = MEMORY_ITEMS.length * 2; // 4 x 4
export const MEMORY_SECONDS = 45;
export const MEMORY_MAX_FLIPS = 200;

export const MEMORY_SCORING = {
  pair: 100,
  /** Completion bonus per second left on the clock. */
  perSecondLeft: 10,
  /** Completion bonus per move below this par (8 moves is perfect). */
  movePar: 24,
  perMoveUnderPar: 10,
} as const;

/** Card i shows MEMORY_ITEMS[layout[i]]. Shuffled per game session. */
export function memoryLayout(seedText: string): number[] {
  const rnd = seededRandom(hashSeed(`memory:${seedText}`));
  const cards = Array.from({ length: MEMORY_CARDS }, (_, i) => i >> 1);
  return shuffleInPlace(cards, rnd);
}

export interface MemoryReplay {
  pairs: number;
  moves: number;
  complete: boolean;
}

/**
 * Replays the tapped card indexes two by two. Returns null when the log is
 * impossible (unknown card, same card twice, re-opening a matched card or
 * playing on after every pair was found). A trailing single tap is ignored.
 */
export function replayMemory(layout: number[], flips: unknown): MemoryReplay | null {
  if (!Array.isArray(flips) || flips.length > MEMORY_MAX_FLIPS) return null;
  if (layout.length !== MEMORY_CARDS) return null;
  const matched = new Array(MEMORY_CARDS).fill(false);
  let pairs = 0;
  let moves = 0;
  for (let k = 0; k + 1 < flips.length; k += 2) {
    const a = flips[k];
    const b = flips[k + 1];
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= MEMORY_CARDS || b >= MEMORY_CARDS) return null;
    if (a === b || matched[a] || matched[b] || pairs === MEMORY_ITEMS.length) return null;
    moves++;
    if (layout[a] === layout[b]) {
      matched[a] = matched[b] = true;
      pairs++;
    }
  }
  if (flips.length % 2 === 1) {
    const last = flips[flips.length - 1];
    if (!Number.isInteger(last) || last < 0 || last >= MEMORY_CARDS || matched[last] || pairs === MEMORY_ITEMS.length) return null;
  }
  return { pairs, moves, complete: pairs === MEMORY_ITEMS.length };
}

export interface MemoryResult {
  score: number;
  pairPoints: number;
  timeBonus: number;
  moveBonus: number;
}

export function memoryScore(r: MemoryReplay, secondsUsed: number): MemoryResult {
  const s = MEMORY_SCORING;
  const pairPoints = r.pairs * s.pair;
  if (!r.complete) return { score: pairPoints, pairPoints, timeBonus: 0, moveBonus: 0 };
  const left = Math.max(0, MEMORY_SECONDS - Math.max(0, Math.floor(secondsUsed)));
  const timeBonus = left * s.perSecondLeft;
  const moveBonus = Math.max(0, s.movePar - r.moves) * s.perMoveUnderPar;
  return { score: pairPoints + timeBonus + moveBonus, pairPoints, timeBonus, moveBonus };
}
