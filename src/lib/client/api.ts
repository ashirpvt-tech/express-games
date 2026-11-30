"use client";
import type { GameId } from "../games";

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

export const api = {
  registerPlayer: (displayName: string) =>
    request<PlayerCredentials>("/api/players", { method: "POST", body: JSON.stringify({ displayName }) }),
  startSession: (p: PlayerCredentials, gameId: GameId) =>
    request<{ sessionId: string; durationSeconds: number }>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ playerId: p.playerId, token: p.token, gameId }),
    }),
  submitScore: (p: PlayerCredentials, sessionId: string, score: number, durationSeconds: number) =>
    request<{ saved: { score: number }; best: PlayerBest | null; bestWeek: PlayerBest | null; isNewBest: boolean }>("/api/scores", {
      method: "POST",
      body: JSON.stringify({ playerId: p.playerId, token: p.token, sessionId, score, durationSeconds }),
    }),
  leaderboard: (gameId: GameId, period: "week" | "all", playerId?: string) =>
    request<{ entries: LeaderboardEntry[]; me: PlayerBest | null }>(
      `/api/leaderboard?game=${gameId}&period=${period}${playerId ? `&player=${playerId}` : ""}`,
    ),
};
