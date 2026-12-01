import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export function newPlayerToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isValidToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** Salted hash of the client IP, used only for rate limiting. */
export function clientHash(req: NextRequest): string | null {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip");
  if (!ip) return null;
  const salt = process.env.RATE_LIMIT_SALT ?? "waschengel-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/** Reject cross-site POSTs (basic CSRF guard). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Device id for the "one voucher per device" rule: a random value in an
// httpOnly cookie. Only its hash is stored.
// ---------------------------------------------------------------------------
export const DEVICE_COOKIE = "we_dev";

export function readDeviceId(req: NextRequest): string | null {
  const v = req.cookies.get(DEVICE_COOKIE)?.value;
  return v && /^[A-Za-z0-9_-]{32,64}$/.test(v) ? v : null;
}

export function newDeviceId(): string {
  return randomBytes(24).toString("base64url");
}

export function deviceCookie(value: string) {
  return {
    name: DEVICE_COOKIE,
    value,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  };
}

// ---------------------------------------------------------------------------
// Staff PIN (env STAFF_PIN), compared in constant time.
// ---------------------------------------------------------------------------
export function staffPinConfigured(): boolean {
  return (process.env.STAFF_PIN ?? "").trim().length >= 4;
}

export function staffPinMatches(pin: unknown): boolean {
  const expected = (process.env.STAFF_PIN ?? "").trim();
  if (expected.length < 4 || typeof pin !== "string" || pin.length > 100) return false;
  const a = createHash("sha256").update(pin.trim()).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
