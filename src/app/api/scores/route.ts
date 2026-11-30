import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { hashToken, isValidToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { isGameId } from "@/lib/games";
import { isUuid } from "@/lib/validation";

// Submit a finished attempt. Every attempt is stored; validation happens in
// the trusted database function (or the dev store with identical rules).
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
    const saved = await store.submitScore(body.sessionId, body.playerId, hashToken(body.token), body.score, body.durationSeconds);
    const gameId = saved.gameId;
    if (!isGameId(gameId)) return errorResponse("server_error", 500);
    const [best, bestWeek] = await Promise.all([
      store.playerBest(gameId, body.playerId, "all"),
      store.playerBest(gameId, body.playerId, "week"),
    ]);
    return NextResponse.json({ saved, best, bestWeek, isNewBest: best?.bestScore === saved.score && saved.score > 0 }, { status: 201 });
  });
}
