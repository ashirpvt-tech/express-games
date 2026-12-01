import { NextResponse, type NextRequest } from "next/server";
import { getStore } from "@/lib/server/store";
import { clientHash, staffPinConfigured, staffPinMatches } from "@/lib/server/security";
import { errorResponse, handle, readJson } from "@/lib/server/http";
import { normalizeRewardCode } from "@/lib/levels";

const MAX_PIN_FAILURES = 10; // per IP in 15 minutes

// Staff only: check or redeem a voucher code. Protected by the STAFF_PIN
// environment variable; wrong PINs are counted and lock the IP for 15 minutes.
export function POST(req: NextRequest) {
  return handle(async () => {
    if (!staffPinConfigured()) return errorResponse("staff_not_configured", 503);
    const body = await readJson(req);
    if (!body) return errorResponse("bad_request");
    const store = getStore();
    const who = clientHash(req) ?? "unknown";
    if ((await store.staffPinFailures(who)) >= MAX_PIN_FAILURES) return errorResponse("staff_locked", 429);
    if (!staffPinMatches(body.pin)) {
      await store.recordStaffPinFailure(who);
      return errorResponse("staff_wrong_pin", 401);
    }
    if (body.action === "login") return NextResponse.json({ ok: true });

    const code = normalizeRewardCode(body.code);
    if (!code) return errorResponse("staff_bad_code");
    const headers = { "Cache-Control": "no-store" };
    if (body.action === "check") {
      const reward = await store.checkReward(code);
      return NextResponse.json({ status: reward ? "found" : "not_found", reward, now: new Date().toISOString() }, { headers });
    }
    if (body.action === "redeem") {
      const r = await store.redeemReward(code);
      return NextResponse.json({ ...r, now: new Date().toISOString() }, { headers });
    }
    return errorResponse("bad_request");
  });
}
