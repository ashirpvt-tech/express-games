import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { hashToken, isValidToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { verifyAttempt } from "@/lib/server/verifiedScores";
import { isGameId } from "@/lib/games";
import { isUuid } from "@/lib/validation";
import { isVerifiedGame } from "@/games/verified";

// Submit a finished attempt. Every attempt is stored; validation happens in
// the trusted database function (or the dev store with identical rules).
// Memory Match and Sudoku scores are recomputed here from the player's moves.
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await readJson(req);
    if (
      !body || !isUuid(body.sessionId) || !isUuid(body.playerId) || !isValidToken(body.token) ||
      typeof body.score !== "number" || typeof body.durationSeconds !== "number"
    ) {
      return errorResponse("bad_request");
    }
    const store = getStore();
    let score = body.score;
    let durationSeconds = body.durationSeconds;

    const session = await store.getSession(body.sessionId);
    if (!session || session.playerId !== body.playerId) return errorResponse("invalid_session");
    if (isVerifiedGame(session.gameId)) {
      if (session.submitted) return errorResponse("session_used");
      if (!Number.isFinite(durationSeconds) || durationSeconds < 0) return errorResponse("invalid_duration");
      const elapsed = (Date.now() - session.startedAt) / 1000;
      ({ score, durationSeconds } = verifyAttempt(session.gameId, body.sessionId, body.proof, durationSeconds, elapsed));
    }

    const saved = await store.submitScore(body.sessionId, body.playerId, hashToken(body.token), score, durationSeconds);
    const gameId = saved.gameId;
    if (!isGameId(gameId)) return errorResponse("server_error", 500);
    const [best, bestWeek] = await Promise.all([
      store.playerBest(gameId, body.playerId, "all"),
      store.playerBest(gameId, body.playerId, "week"),
    ]);
    return NextResponse.json({ saved, best, bestWeek, isNewBest: best?.bestScore === saved.score && saved.score > 0 }, { status: 201 });
  });
}
