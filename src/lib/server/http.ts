import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { StoreError } from "./types";
import { sameOrigin } from "./security";

const STATUS: Record<string, number> = {
  rate_limited: 429,
  invalid_player: 401,
  not_configured: 503,
  db_error: 500,
};

export function errorResponse(code: string, status?: number) {
  return NextResponse.json({ error: code }, { status: status ?? STATUS[code] ?? 400, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  if (!sameOrigin(req)) return null;
  const text = await req.text();
  if (text.length > 2000) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

export function handle(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((e: unknown) => {
    if (e instanceof StoreError) return errorResponse(e.code);
    console.error(e);
    return errorResponse("server_error", 500);
  });
}
