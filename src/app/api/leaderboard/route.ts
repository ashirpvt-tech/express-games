import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { errorResponse, handle } from "@/lib/server/http";
import { isGameId } from "@/lib/games";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

// Public top 10 (best score per player). Player ids are not exposed; the
// current player's row is flagged instead.
export function GET(req: NextRequest) {
  return handle(async () => {
    const q = req.nextUrl.searchParams;
    const gameId = q.get("game");
    const period = q.get("period") === "week" ? "week" : "all";
    const playerId = q.get("player");
    if (!isGameId(gameId)) return errorResponse("bad_request");
    const store = getStore();
    const [rows, me] = await Promise.all([
      store.leaderboard(gameId, period, 10),
      isUuid(playerId) ? store.playerBest(gameId, playerId, period) : Promise.resolve(null),
    ]);
    return NextResponse.json(
      {
        game: gameId,
        period,
        entries: rows.map(({ playerId: id, ...r }) => ({ ...r, isMe: id === playerId })),
        me,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
