import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { GAME_RULES, type GameId } from "../games";
import { checkScore } from "../validation";
import { StoreError, type LeaderboardRow, type Period, type PlayerReward, type StaffReward, type Store } from "./types";
import {
  REWARD_AMOUNT_EUR, REWARD_CODE_ALPHABET, REWARD_COOLDOWN_DAYS, REWARD_MAX_PER_IP_PER_DAY, REWARD_VALID_DAYS, earnsReward,
} from "../levels";

// Development-only store with the same rules as the SQL functions.
interface Player { id: string; displayName: string; tokenHash: string; clientHash: string | null; createdAt: number }
interface Session { id: string; playerId: string; gameId: GameId; startedAt: number; submittedAt: number | null }
interface Score { id: string; playerId: string; gameId: GameId; score: number; durationSeconds: number; createdAt: number }
interface Reward {
  code: string; playerId: string; scoreId: string; gameId: GameId; score: number;
  deviceHash: string | null; clientHash: string | null; createdAt: number; expiresAt: number; redeemedAt: number | null;
}
const DAY = 86_400_000;

export function weekStart(now = new Date()): number {
  // Monday 00:00 in Europe/Berlin
  const berlin = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
  const offset = berlin.getTime() - new Date(now.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  const day = (berlin.getDay() + 6) % 7;
  berlin.setHours(0, 0, 0, 0);
  berlin.setDate(berlin.getDate() - day);
  return berlin.getTime() - offset;
}

export function createMemoryStore(): Store {
  type Db = { players: Map<string, Player>; sessions: Map<string, Session>; scores: Score[]; rewards?: Reward[]; pinFails?: { c: string; at: number }[] };
  const g = globalThis as unknown as { __weStore?: Db };
  const s: Db = (g.__weStore ??= { players: new Map(), sessions: new Map(), scores: [] as Score[] });
  const rewards = (s.rewards ??= []);
  const pinFails = (s.pinFails ??= []);

  const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
  const toPlayerReward = (r: Reward): PlayerReward => ({
    code: r.code, gameId: r.gameId, score: r.score, amountEur: REWARD_AMOUNT_EUR,
    createdAt: iso(r.createdAt)!, expiresAt: iso(r.expiresAt)!, redeemedAt: iso(r.redeemedAt),
  });
  const toStaffReward = (r: Reward): StaffReward => ({ ...toPlayerReward(r), displayName: s.players.get(r.playerId)?.displayName ?? "?" });
  const newCode = () => {
    let x = "";
    for (let i = 0; i < 8; i++) x += REWARD_CODE_ALPHABET[randomInt(REWARD_CODE_ALPHABET.length)];
    return `WE-${x.slice(0, 4)}-${x.slice(4)}`;
  };

  const checkPlayer = (id: string, tokenHash: string) => {
    const p = s.players.get(id);
    if (!p || p.tokenHash !== tokenHash) throw new StoreError("invalid_player");
    return p;
  };

  const best = (gameId: GameId, period: Period) => {
    const from = period === "week" ? weekStart() : 0;
    const byPlayer = new Map<string, Score>();
    for (const sc of s.scores) {
      if (sc.gameId !== gameId || sc.createdAt < from) continue;
      const cur = byPlayer.get(sc.playerId);
      if (!cur || sc.score > cur.score || (sc.score === cur.score && sc.createdAt < cur.createdAt)) byPlayer.set(sc.playerId, sc);
    }
    return [...byPlayer.values()].sort((a, b) => b.score - a.score || a.createdAt - b.createdAt);
  };

  return {
    async getSession(sessionId) {
      const x = s.sessions.get(sessionId);
      return x ? { playerId: x.playerId, gameId: x.gameId, startedAt: x.startedAt, submitted: x.submittedAt !== null } : null;
    },
    async createPlayer(displayName, tokenHash, clientHash) {
      const hourAgo = Date.now() - 3_600_000;
      if (clientHash && [...s.players.values()].filter((p) => p.clientHash === clientHash && p.createdAt > hourAgo).length >= 30) {
        throw new StoreError("rate_limited");
      }
      const p: Player = { id: randomUUID(), displayName, tokenHash, clientHash, createdAt: Date.now() };
      s.players.set(p.id, p);
      return { id: p.id, displayName };
    },
    async startSession(playerId, tokenHash, gameId) {
      checkPlayer(playerId, tokenHash);
      const minuteAgo = Date.now() - 60_000;
      if ([...s.sessions.values()].filter((x) => x.playerId === playerId && x.startedAt > minuteAgo).length >= 8) {
        throw new StoreError("rate_limited");
      }
      const session: Session = { id: randomUUID(), playerId, gameId, startedAt: Date.now(), submittedAt: null };
      s.sessions.set(session.id, session);
      return { sessionId: session.id, durationSeconds: GAME_RULES[gameId].durationSeconds };
    },
    async submitScore(sessionId, playerId, tokenHash, score, durationSeconds) {
      checkPlayer(playerId, tokenHash);
      const session = s.sessions.get(sessionId);
      if (!session || session.playerId !== playerId) throw new StoreError("invalid_session");
      if (session.submittedAt) throw new StoreError("session_used");
      const elapsed = (Date.now() - session.startedAt) / 1000;
      if (elapsed > 900) throw new StoreError("session_expired");
      const check = checkScore(session.gameId, score, durationSeconds, elapsed);
      if (!check.ok) throw new StoreError(check.error);
      session.submittedAt = Date.now();
      const row: Score = { id: randomUUID(), playerId, gameId: session.gameId, score, durationSeconds, createdAt: Date.now() };
      s.scores.push(row);
      return { scoreId: row.id, gameId: row.gameId, score, createdAt: new Date(row.createdAt).toISOString() };
    },
    async leaderboard(gameId, period, limit) {
      return best(gameId, period).slice(0, limit).map<LeaderboardRow>((sc, i) => ({
        rank: i + 1,
        playerId: sc.playerId,
        displayName: s.players.get(sc.playerId)?.displayName ?? "?",
        bestScore: sc.score,
        achievedAt: new Date(sc.createdAt).toISOString(),
      }));
    },
    async playerBest(gameId, playerId, period) {
      const list = best(gameId, period);
      const idx = list.findIndex((x) => x.playerId === playerId);
      if (idx < 0) return null;
      const from = period === "week" ? weekStart() : 0;
      const attempts = s.scores.filter((x) => x.playerId === playerId && x.gameId === gameId && x.createdAt >= from).length;
      return { rank: idx + 1, bestScore: list[idx].score, achievedAt: new Date(list[idx].createdAt).toISOString(), attempts };
    },
    async issueReward(scoreId, playerId, tokenHash, deviceHash, clientHash) {
      checkPlayer(playerId, tokenHash);
      const sc = s.scores.find((x) => x.id === scoreId);
      if (!sc || sc.playerId !== playerId) throw new StoreError("invalid_score");
      if (Date.now() - sc.createdAt > 15 * 60_000) throw new StoreError("session_expired");
      const none = { code: null, gameId: sc.gameId, createdAt: null, expiresAt: null, redeemedAt: null };
      if (!earnsReward(sc.gameId, sc.score)) return { status: "not_eligible", ...none };
      const out = (status: "won" | "already_won", r: Reward) => ({
        status, code: r.playerId === playerId ? r.code : null, gameId: r.gameId,
        createdAt: iso(r.createdAt), expiresAt: iso(r.expiresAt), redeemedAt: iso(r.redeemedAt),
      });
      const same = rewards.find((r) => r.scoreId === scoreId);
      if (same) return out("won", same);
      const since = Date.now() - REWARD_COOLDOWN_DAYS * DAY;
      const recent = rewards
        .filter((r) => r.createdAt > since && (r.playerId === playerId || (deviceHash !== null && r.deviceHash === deviceHash)))
        .sort((a, b) => b.createdAt - a.createdAt)[0];
      if (recent) return out("already_won", recent);
      if (clientHash && rewards.filter((r) => r.clientHash === clientHash && r.createdAt > Date.now() - DAY).length >= REWARD_MAX_PER_IP_PER_DAY) {
        return { status: "limit_reached", ...none };
      }
      let code = newCode();
      while (rewards.some((r) => r.code === code)) code = newCode();
      const r: Reward = {
        code, playerId, scoreId, gameId: sc.gameId, score: sc.score, deviceHash, clientHash,
        createdAt: Date.now(), expiresAt: Date.now() + REWARD_VALID_DAYS * DAY, redeemedAt: null,
      };
      rewards.push(r);
      return out("won", r);
    },
    async playerRewards(playerId, tokenHash) {
      checkPlayer(playerId, tokenHash);
      return rewards.filter((r) => r.playerId === playerId).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10).map(toPlayerReward);
    },
    async checkReward(code) {
      const r = rewards.find((x) => x.code === code);
      return r ? toStaffReward(r) : null;
    },
    async redeemReward(code) {
      const r = rewards.find((x) => x.code === code);
      if (!r) return { status: "not_found", reward: null };
      if (r.redeemedAt !== null) return { status: "already_redeemed", reward: toStaffReward(r) };
      if (r.expiresAt <= Date.now()) return { status: "expired", reward: toStaffReward(r) };
      r.redeemedAt = Date.now();
      return { status: "redeemed", reward: toStaffReward(r) };
    },
    async staffPinFailures(clientHash) {
      const since = Date.now() - 15 * 60_000;
      return pinFails.filter((f) => f.c === clientHash && f.at > since).length;
    },
    async recordStaffPinFailure(clientHash) {
      pinFails.push({ c: clientHash, at: Date.now() });
    },
  };
}
