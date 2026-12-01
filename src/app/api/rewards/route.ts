import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { hashToken, isValidToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { isUuid } from "@/lib/validation";

// The player's own vouchers (needs the secret token kept on the phone).
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await readJson(req);
    if (!body || !isUuid(body.playerId) || !isValidToken(body.token)) return errorResponse("bad_request");
    const rewards = await getStore().playerRewards(body.playerId, hashToken(body.token));
    return NextResponse.json({ rewards, now: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  });
}
