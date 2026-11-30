// Game catalogue + scoring rules. Keep in sync with the `games` table in
// supabase/migrations (the database enforces the same limits).

export type GameId = "memory_match" | "sudoku" | "snake" | "bubble" | "interior";

export interface GameRules {
  id: GameId;
  durationSeconds: number;
  maxScore: number;
  maxPointsPerSecond: number;
  flatBonus: number;
  scoreStep: number;
}

// Order here is the order on the home screen and the leaderboard tabs.
export const GAME_RULES: Record<GameId, GameRules> = {
  // Memory/Sudoku scores are recomputed by the server from the player's moves
  // (src/games/verified.ts); these limits are an extra safety net.
  memory_match: { id: "memory_match", durationSeconds: 45, maxScore: 1500, maxPointsPerSecond: 100, flatBonus: 1000, scoreStep: 10 },
  sudoku: { id: "sudoku", durationSeconds: 600, maxScore: 2400, maxPointsPerSecond: 1, flatBonus: 2400, scoreStep: 5 },
  snake: { id: "snake", durationSeconds: 60, maxScore: 1800, maxPointsPerSecond: 30, flatBonus: 20, scoreStep: 10 },
  bubble: { id: "bubble", durationSeconds: 30, maxScore: 1800, maxPointsPerSecond: 60, flatBonus: 0, scoreStep: 5 },
  interior: { id: "interior", durationSeconds: 45, maxScore: 1500, maxPointsPerSecond: 100, flatBonus: 900, scoreStep: 1 },
};

export const GAME_IDS: GameId[] = ["memory_match", "sudoku", "snake", "bubble", "interior"];

/** Shown with a small "NEW" label on the home screen. */
export const NEW_GAMES: GameId[] = ["memory_match", "sudoku"];

export function isGameId(value: unknown): value is GameId {
  return typeof value === "string" && value in GAME_RULES;
}

// Points used inside the games
export const SNAKE_POINTS = 10;
export const BUBBLE_POINTS = { normal: 10, golden: 25, dirty: -15 } as const;
export const INTERIOR_POINTS = {
  perRegionPercent: 1, // 100 points for a fully cleaned area
  regionCleanBonus: 50, // each area at >= 95 %
  completionBonus: 300, // every area clean
  perSecondLeft: 10, // time bonus when everything is clean
} as const;
