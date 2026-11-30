import "server-only";
import { randomUUID } from "node:crypto";
import { GAME_RULES, type GameId } from "../games";
import { checkScore } from "../validation";
import { StoreError, type LeaderboardRow, type Period, type Store } from "./types";

// Development-only store with the same rules as the SQL functions.
interface Player { id: string; displayName: string; tokenHash: string; clientHash: string | null; createdAt: number }
interface Session { id: string; playerId: string; gameId: GameId; startedAt: number; submittedAt: number | null }
interface Score { id: string; playerId: string; gameId: GameId; score: number; durationSeconds: number; createdAt: number }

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
  type Db = { players: Map<string, Player>; sessions: Map<string, Session>; scores: Score[] };
  const g = globalThis as unknown as { __weStore?: Db };
  const s: Db = (g.__weStore ??= { players: new Map(), sessions: new Map(), scores: [] as Score[] });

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
  };
}
