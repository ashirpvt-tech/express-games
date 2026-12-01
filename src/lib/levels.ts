// Level + reward rules, shared by the browser (HUD, difficulty) and the server
// (deciding whether a verified score earns a voucher).
// Keep REWARD_MIN_SCORE in sync with `reward_rules` in
// supabase/migrations/20261202000000_rewards.sql (tests/levels.test.ts checks it).
import type { GameId } from "./games";

export type Level = 1 | 2 | 3;
export const MAX_LEVEL: Level = 3;

/**
 * What it takes to reach Level 2 and Level 3.
 * - "score": points in the current round.
 * - "progress": share of the puzzle solved (Sudoku: 1 = solved).
 */
export interface LevelRule {
  measure: "score" | "progress";
  level2: number;
  level3: number;
}

export const LEVEL_RULES: Record<GameId, LevelRule> = {
  memory_match: { measure: "score", level2: 300, level3: 600 }, // 3 pairs, 6 pairs
  sudoku: { measure: "progress", level2: 0.5, level3: 1 }, // half the empty cells, solved
  snake: { measure: "score", level2: 60, level3: 150 },
  bubble: { measure: "score", level2: 150, level3: 350 },
  interior: { measure: "score", level2: 250, level3: 600 },
};

/**
 * Minimum server-verified score that earns the voucher (= Level 3).
 * Sudoku: any solved puzzle (unsolved grids always score 0).
 */
export const REWARD_MIN_SCORE: Record<GameId, number> = {
  memory_match: 600,
  sudoku: 1,
  snake: 150,
  bubble: 350,
  interior: 600,
};

export const REWARD_AMOUNT_EUR = 5;
/** A voucher can be redeemed for this many days. */
export const REWARD_VALID_DAYS = 30;
/** One voucher per player and per device in this many days. */
export const REWARD_COOLDOWN_DAYS = 30;
/** Safety net against farming with new names: vouchers per IP per 24 h. */
export const REWARD_MAX_PER_IP_PER_DAY = 15;

export function levelFor(gameId: GameId, score: number, progress: number): Level {
  const r = LEVEL_RULES[gameId];
  const v = r.measure === "score" ? score : progress;
  if (v >= r.level3) return 3;
  if (v >= r.level2) return 2;
  return 1;
}

/** 0..1 progress towards the next level (1 once Level 3 is reached). */
export function levelProgress(gameId: GameId, score: number, progress: number): number {
  const r = LEVEL_RULES[gameId];
  const v = r.measure === "score" ? score : progress;
  if (v >= r.level3) return 1;
  const [from, to] = v >= r.level2 ? [r.level2, r.level3] : [0, r.level2];
  return Math.max(0, Math.min(1, (v - from) / (to - from)));
}

export function earnsReward(gameId: GameId, verifiedScore: number): boolean {
  return verifiedScore >= REWARD_MIN_SCORE[gameId];
}

/** Voucher codes look like WE-7KQ2-M9XA (no 0/O/1/I to avoid typos). */
export const REWARD_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Accepts "we7kq2m9xa", "WE-7KQ2-M9XA", "7KQ2 M9XA" … and returns WE-7KQ2-M9XA or null. */
export function normalizeRewardCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length === 10 && s.startsWith("WE")) s = s.slice(2);
  if (s.length !== 8) return null;
  for (const ch of s) if (!REWARD_CODE_ALPHABET.includes(ch)) return null;
  return `WE-${s.slice(0, 4)}-${s.slice(4)}`;
}
