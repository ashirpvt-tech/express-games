import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { hashToken, isValidToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { isGameId } from "@/lib/games";
import { isUuid } from "@/lib/validation";

// Start a game: the server records the start time used for anti-cheat checks.
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await readJson(req);
    if (!body || !isUuid(body.playerId) || !isValidToken(body.token) || !isGameId(body.gameId)) {
      return errorResponse("bad_request");
    }
    const s = await getStore().startSession(body.playerId, hashToken(body.token), body.gameId);
    return NextResponse.json(s, { status: 201 });
  });
}
