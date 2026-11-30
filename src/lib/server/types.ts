import type { GameId } from "../games";

export type Period = "week" | "all";

export interface LeaderboardRow {
  rank: number;
  playerId: string;
  displayName: string;
  bestScore: number;
  achievedAt: string;
}

export interface PlayerBest {
  rank: number;
  bestScore: number;
  achievedAt: string;
  attempts: number;
}

/** Error codes that are safe to show to the client. */
export class StoreError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export interface SessionInfo {
  playerId: string;
  gameId: string;
  /** Server start time in ms since epoch. */
  startedAt: number;
  submitted: boolean;
}

export interface Store {
  getSession(sessionId: string): Promise<SessionInfo | null>;
  createPlayer(displayName: string, tokenHash: string, clientHash: string | null): Promise<{ id: string; displayName: string }>;
  startSession(playerId: string, tokenHash: string, gameId: GameId): Promise<{ sessionId: string; durationSeconds: number }>;
  submitScore(sessionId: string, playerId: string, tokenHash: string, score: number, durationSeconds: number): Promise<{ scoreId: string; gameId: string; score: number; createdAt: string }>;
  leaderboard(gameId: GameId, period: Period, limit: number): Promise<LeaderboardRow[]>;
  playerBest(gameId: GameId, playerId: string, period: Period): Promise<PlayerBest | null>;
}

