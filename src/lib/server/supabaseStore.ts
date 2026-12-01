import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { GameId } from "../games";
import { StoreError, type PlayerReward, type RedeemStatus, type RewardIssueStatus, type StaffReward, type Store } from "./types";

const KNOWN_ERRORS = new Set([
  "invalid_name", "invalid_token", "rate_limited", "invalid_player", "invalid_game", "invalid_session",
  "session_used", "session_expired", "invalid_score", "invalid_duration", "implausible_score",
]);

function fail(error: { message?: string } | null): never {
  const msg = error?.message ?? "db_error";
  if (KNOWN_ERRORS.has(msg)) throw new StoreError(msg);
  console.error("[supabase]", error);
  throw new StoreError("db_error");
}

interface RewardRow {
  code: string;
  game_id: string;
  score: number;
  amount_eur: number;
  created_at: string;
  expires_at: string;
  redeemed_at: string | null;
  display_name?: string;
}

function toReward(r: RewardRow): PlayerReward {
  return { code: r.code, gameId: r.game_id, score: r.score, amountEur: r.amount_eur, createdAt: r.created_at, expiresAt: r.expires_at, redeemedAt: r.redeemed_at };
}

function toStaffReward(r: RewardRow): StaffReward {
  return { ...toReward(r), displayName: r.display_name ?? "" };
}

export function createSupabaseStore(url: string, serviceKey: string): Store {
  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async getSession(sessionId) {
      // service role only (RLS keeps game_sessions closed to browsers)
      const { data, error } = await db
        .from("game_sessions")
        .select("player_id, game_id, started_at, submitted_at")
        .eq("id", sessionId)
        .maybeSingle();
      if (error) fail(error);
      if (!data) return null;
      return { playerId: data.player_id, gameId: data.game_id, startedAt: new Date(data.started_at).getTime(), submitted: data.submitted_at !== null };
    },
    async createPlayer(displayName, tokenHash, clientHash) {
      const { data, error } = await db.rpc("create_player", {
        p_display_name: displayName, p_token_hash: tokenHash, p_client_hash: clientHash,
      });
      if (error || !data?.[0]) fail(error);
      return { id: data[0].id, displayName: data[0].display_name };
    },
    async startSession(playerId, tokenHash, gameId: GameId) {
      const { data, error } = await db.rpc("start_game_session", {
        p_player_id: playerId, p_token_hash: tokenHash, p_game_id: gameId,
      });
      if (error || !data?.[0]) fail(error);
      return { sessionId: data[0].session_id, durationSeconds: data[0].duration_seconds };
    },
    async submitScore(sessionId, playerId, tokenHash, score, durationSeconds) {
      const { data, error } = await db.rpc("submit_game_score", {
        p_session_id: sessionId, p_player_id: playerId, p_token_hash: tokenHash,
        p_score: score, p_duration_seconds: durationSeconds,
      });
      if (error || !data?.[0]) fail(error);
      const r = data[0];
      return { scoreId: r.score_id, gameId: r.game_id, score: r.score, createdAt: r.created_at };
    },
    async leaderboard(gameId, period, limit) {
      const { data, error } = await db.rpc("get_leaderboard", { p_game_id: gameId, p_period: period, p_limit: limit });
      if (error) fail(error);
      return (data ?? []).map((r: { rank: number; player_id: string; display_name: string; best_score: number; achieved_at: string }) => ({
        rank: Number(r.rank), playerId: r.player_id, displayName: r.display_name, bestScore: r.best_score, achievedAt: r.achieved_at,
      }));
    },
    async playerBest(gameId, playerId, period) {
      const { data, error } = await db.rpc("get_player_best", { p_game_id: gameId, p_player_id: playerId, p_period: period });
      if (error) fail(error);
      const r = data?.[0];
      if (!r) return null;
      return { rank: Number(r.rank), bestScore: r.best_score, achievedAt: r.achieved_at, attempts: Number(r.attempts) };
    },
    async issueReward(scoreId, playerId, tokenHash, deviceHash, clientHash) {
      const { data, error } = await db.rpc("issue_reward", {
        p_score_id: scoreId, p_player_id: playerId, p_token_hash: tokenHash, p_device_hash: deviceHash, p_client_hash: clientHash,
      });
      if (error || !data?.[0]) fail(error);
      const r = data[0];
      return {
        status: r.status as RewardIssueStatus, code: r.code, gameId: r.game_id,
        createdAt: r.created_at, expiresAt: r.expires_at, redeemedAt: r.redeemed_at,
      };
    },
    async playerRewards(playerId, tokenHash) {
      const { data, error } = await db.rpc("get_player_rewards", { p_player_id: playerId, p_token_hash: tokenHash });
      if (error) fail(error);
      return ((data ?? []) as RewardRow[]).map(toReward);
    },
    async checkReward(code) {
      const { data, error } = await db.rpc("check_reward", { p_code: code });
      if (error) fail(error);
      const r = (data as RewardRow[] | null)?.[0];
      return r ? toStaffReward(r) : null;
    },
    async redeemReward(code) {
      const { data, error } = await db.rpc("redeem_reward", { p_code: code });
      if (error || !data?.[0]) fail(error);
      const r = data[0] as RewardRow & { status: RedeemStatus };
      return { status: r.status, reward: r.status === "not_found" ? null : toStaffReward(r) };
    },
    async staffPinFailures(clientHash) {
      const { data, error } = await db.rpc("staff_pin_failures_recent", { p_client_hash: clientHash });
      if (error) fail(error);
      return Number(data ?? 0);
    },
    async recordStaffPinFailure(clientHash) {
      const { error } = await db.rpc("record_staff_pin_failure", { p_client_hash: clientHash });
      if (error) fail(error);
    },
  };
}
