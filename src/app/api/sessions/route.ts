import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { hashToken, isValidToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { isGameId } from "@/lib/games";
import { isUuid } from "@/lib/validation";
import { createSetup, isVerifiedGame } from "@/games/verified";
import { isDifficulty } from "@/games/sudokuEngine";

// Start a game: the server records the start time used for anti-cheat checks.
// Memory Match and Sudoku also get their card layout / puzzle from here.
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await readJson(req);
    if (!body || !isUuid(body.playerId) || !isValidToken(body.token) || !isGameId(body.gameId)) {
      return errorResponse("bad_request");
    }
    if (body.variant !== undefined && !isDifficulty(body.variant)) return errorResponse("bad_request");
    const s = await getStore().startSession(body.playerId, hashToken(body.token), body.gameId);
    const setup = isVerifiedGame(body.gameId) ? createSetup(body.gameId, s.sessionId, body.variant) : undefined;
    return NextResponse.json({ ...s, setup }, { status: 201 });
  });
}
