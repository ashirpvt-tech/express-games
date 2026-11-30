import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { clientHash, hashToken, newPlayerToken } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { validateDisplayName } from "@/lib/validation";

// Register a display name. Returns a secret token the phone keeps.
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await readJson(req);
    if (!body) return errorResponse("bad_request");
    const v = validateDisplayName(body.displayName);
    if (!v.ok) return errorResponse(`name_${v.error}`);
    const token = newPlayerToken();
    const player = await getStore().createPlayer(v.name, hashToken(token), clientHash(req));
    return NextResponse.json({ playerId: player.id, displayName: player.displayName, token }, { status: 201 });
  });
}
