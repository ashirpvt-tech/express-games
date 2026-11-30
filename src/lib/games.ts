// Game catalogue + scoring rules. Keep in sync with the `games` table in
// supabase/migrations (the database enforces the same limits).

export type GameId = "snake" | "bubble" | "interior";

export interface GameRules {
  id: GameId;
  durationSeconds: number;
  maxScore: number;
  maxPointsPerSecond: number;
  flatBonus: number;
  scoreStep: number;
}

export const GAME_RULES: Record<GameId, GameRules> = {
  snake: { id: "snake", durationSeconds: 60, maxScore: 1800, maxPointsPerSecond: 30, flatBonus: 20, scoreStep: 10 },
  bubble: { id: "bubble", durationSeconds: 30, maxScore: 1800, maxPointsPerSecond: 60, flatBonus: 0, scoreStep: 5 },
  interior: { id: "interior", durationSeconds: 45, maxScore: 1500, maxPointsPerSecond: 100, flatBonus: 900, scoreStep: 1 },
};

export const GAME_IDS = Object.keys(GAME_RULES) as GameId[];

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
