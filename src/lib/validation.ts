import { GAME_RULES, type GameId } from "./games";

export const NAME_MIN = 2;
export const NAME_MAX = 20;
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .'_-]*$/u;

// Small blocklist; extend as needed (German + English).
const BLOCKED = ["fuck", "shit", "nazi", "hitler", "fick", "arsch", "hure", "nutte", "fotze", "wichser", "admin", "waschengel"];

export type NameError = "too_short" | "too_long" | "invalid_chars" | "blocked";

export function normalizeName(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function validateDisplayName(raw: unknown): { ok: true; name: string } | { ok: false; error: NameError } {
  if (typeof raw !== "string") return { ok: false, error: "too_short" };
  const name = normalizeName(raw);
  if (name.length < NAME_MIN) return { ok: false, error: "too_short" };
  if (name.length > NAME_MAX) return { ok: false, error: "too_long" };
  if (!NAME_PATTERN.test(name)) return { ok: false, error: "invalid_chars" };
  const flat = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (BLOCKED.some((w) => flat.includes(w))) return { ok: false, error: "blocked" };
  return { ok: true, name };
}

export type ScoreError = "invalid_score" | "invalid_duration" | "implausible_score";

/**
 * Anti-cheat plausibility check. `elapsedSeconds` must come from the server
 * clock (time since the server issued the game session).
 */
export function checkScore(
  gameId: GameId,
  score: unknown,
  durationSeconds: unknown,
  elapsedSeconds: number,
): { ok: true } | { ok: false; error: ScoreError } {
  const rules = GAME_RULES[gameId];
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > rules.maxScore || score % rules.scoreStep !== 0) {
    return { ok: false, error: "invalid_score" };
  }
  if (
    typeof durationSeconds !== "number" ||
    !Number.isInteger(durationSeconds) ||
    durationSeconds < 0 ||
    durationSeconds > rules.durationSeconds + 1 ||
    durationSeconds > elapsedSeconds + 3
  ) {
    return { ok: false, error: "invalid_duration" };
  }
  const effective = Math.min(durationSeconds, elapsedSeconds + 2);
  const cap = Math.min(rules.maxScore, rules.maxPointsPerSecond * effective + rules.flatBonus);
  if (score > cap) return { ok: false, error: "implausible_score" };
  return { ok: true };
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
