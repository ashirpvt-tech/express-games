"use client";
import { useEffect, useState } from "react";
import { api, ApiError, type PlayerCredentials, type PlayerReward } from "./api";

export type RewardsState =
  | { kind: "loading" }
  | { kind: "ready"; rewards: PlayerReward[]; now: number }
  | { kind: "error"; code: string };

/** The current player's vouchers (newest first). */
export function useMyRewards(player: PlayerCredentials | null) {
  const [state, setState] = useState<RewardsState>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!player) return;
    let cancelled = false;
    api
      .myRewards(player)
      .then((r) => !cancelled && setState({ kind: "ready", rewards: r.rewards, now: new Date(r.now).getTime() }))
      .catch((e) => !cancelled && setState({ kind: "error", code: e instanceof ApiError ? e.code : "generic" }));
    return () => {
      cancelled = true;
    };
  }, [player, reload]);
  return { state, retry: () => setReload((n) => n + 1) };
}

export function isActive(r: PlayerReward, now: number) {
  return !r.redeemedAt && new Date(r.expiresAt).getTime() > now;
}
