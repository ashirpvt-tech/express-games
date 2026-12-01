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

export type RewardIssueStatus = "won" | "already_won" | "not_eligible" | "limit_reached";

export interface RewardIssue {
  status: RewardIssueStatus;
  /** Only set for the player's own voucher. */
  code: string | null;
  gameId: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  redeemedAt: string | null;
}

export interface PlayerReward {
  code: string;
  gameId: string;
  score: number;
  amountEur: number;
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
}

export interface StaffReward extends PlayerReward {
  displayName: string;
}

export type RedeemStatus = "redeemed" | "already_redeemed" | "expired" | "not_found";

export interface Store {
  getSession(sessionId: string): Promise<SessionInfo | null>;
  createPlayer(displayName: string, tokenHash: string, clientHash: string | null): Promise<{ id: string; displayName: string }>;
  startSession(playerId: string, tokenHash: string, gameId: GameId): Promise<{ sessionId: string; durationSeconds: number }>;
  submitScore(sessionId: string, playerId: string, tokenHash: string, score: number, durationSeconds: number): Promise<{ scoreId: string; gameId: string; score: number; createdAt: string }>;
  leaderboard(gameId: GameId, period: Period, limit: number): Promise<LeaderboardRow[]>;
  playerBest(gameId: GameId, playerId: string, period: Period): Promise<PlayerBest | null>;
  /** Issue the Level 3 voucher for a saved score (the store re-checks the score). */
  issueReward(scoreId: string, playerId: string, tokenHash: string, deviceHash: string | null, clientHash: string | null): Promise<RewardIssue>;
  playerRewards(playerId: string, tokenHash: string): Promise<PlayerReward[]>;
  checkReward(code: string): Promise<StaffReward | null>;
  redeemReward(code: string): Promise<{ status: RedeemStatus; reward: StaffReward | null }>;
  staffPinFailures(clientHash: string): Promise<number>;
  recordStaffPinFailure(clientHash: string): Promise<void>;
}

