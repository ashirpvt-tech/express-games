"use client";
import type { GameId } from "../games";
import type { GameProof, GameSetup } from "@/games/verified";

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  } catch {
    throw new ApiError("network", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error ?? "generic", res.status);
  return data as T;
}

export interface PlayerCredentials { playerId: string; token: string; displayName: string }
export interface PlayerBest { rank: number; bestScore: number; achievedAt: string; attempts: number }
export interface LeaderboardEntry { rank: number; displayName: string; bestScore: number; achievedAt: string; isMe: boolean }

export interface RewardInfo {
  status: "won" | "already_won" | "not_eligible" | "limit_reached" | "error";
  code?: string | null;
  gameId?: string | null;
  createdAt?: string | null;
  expiresAt?: string | null;
  redeemedAt?: string | null;
}
export interface PlayerReward { code: string; gameId: string; score: number; amountEur: number; createdAt: string; expiresAt: string; redeemedAt: string | null }
export interface StaffReward extends PlayerReward { displayName: string }
export type RedeemStatus = "redeemed" | "already_redeemed" | "expired" | "not_found";

export const api = {
  registerPlayer: (displayName: string) =>
    request<PlayerCredentials>("/api/players", { method: "POST", body: JSON.stringify({ displayName }) }),
  startSession: (p: PlayerCredentials, gameId: GameId, variant?: string) =>
    request<{ sessionId: string; durationSeconds: number; setup?: GameSetup }>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ playerId: p.playerId, token: p.token, gameId, variant }),
    }),
  submitScore: (p: PlayerCredentials, sessionId: string, score: number, durationSeconds: number, proof?: GameProof) =>
    request<{ saved: { score: number }; best: PlayerBest | null; bestWeek: PlayerBest | null; isNewBest: boolean; reward: RewardInfo | null }>("/api/scores", {
      method: "POST",
      body: JSON.stringify({ playerId: p.playerId, token: p.token, sessionId, score, durationSeconds, proof }),
    }),
  leaderboard: (gameId: GameId, period: "week" | "all", playerId?: string) =>
    request<{ entries: LeaderboardEntry[]; me: PlayerBest | null }>(
      `/api/leaderboard?game=${gameId}&period=${period}${playerId ? `&player=${playerId}` : ""}`,
    ),
  myRewards: (p: PlayerCredentials) =>
    request<{ rewards: PlayerReward[]; now: string }>("/api/rewards", {
      method: "POST",
      body: JSON.stringify({ playerId: p.playerId, token: p.token }),
    }),
  staff: (pin: string, action: "login" | "check" | "redeem", code?: string) =>
    request<{ ok?: boolean; status?: "found" | RedeemStatus; reward?: StaffReward | null; now?: string }>("/api/staff/rewards", {
      method: "POST",
      body: JSON.stringify({ pin, action, code }),
    }),
};
