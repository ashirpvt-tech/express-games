import { test } from "node:test";
import assert from "node:assert/strict";
import { checkScore, validateDisplayName } from "../src/lib/validation";
import { interiorScore } from "../src/games/interiorScoring";
import { GAME_RULES } from "../src/lib/games";

test("display names are trimmed, limited and filtered", () => {
  assert.deepEqual(validateDisplayName("  Jörg   Müller "), { ok: true, name: "Jörg Müller" });
  assert.deepEqual(validateDisplayName("A"), { ok: false, error: "too_short" });
  assert.deepEqual(validateDisplayName("x".repeat(21)), { ok: false, error: "too_long" });
  assert.deepEqual(validateDisplayName("<script>"), { ok: false, error: "invalid_chars" });
  assert.deepEqual(validateDisplayName("f.u.c.k"), { ok: false, error: "blocked" });
  assert.deepEqual(validateDisplayName(42), { ok: false, error: "too_short" });
  assert.equal(validateDisplayName("Alex M.").ok, true);
});

test("scores must be plausible for the time actually played", () => {
  assert.deepEqual(checkScore("snake", 320, 60, 61), { ok: true });
  assert.deepEqual(checkScore("snake", 325, 60, 61), { ok: false, error: "invalid_score" }); // not a multiple of 10
  assert.deepEqual(checkScore("snake", -10, 60, 61), { ok: false, error: "invalid_score" });
  assert.deepEqual(checkScore("snake", 1810, 60, 61), { ok: false, error: "invalid_score" });
  assert.deepEqual(checkScore("bubble", 500, 30, 2), { ok: false, error: "invalid_duration" }); // claims 30s after 2s
  assert.deepEqual(checkScore("bubble", 500, 2, 2), { ok: false, error: "implausible_score" });
  assert.deepEqual(checkScore("bubble", 45, 99, 120), { ok: false, error: "invalid_duration" });
  assert.deepEqual(checkScore("bubble", 450, 30, 31), { ok: true });
  assert.deepEqual(checkScore("interior", 1300, 12, 15), { ok: true });
});

test("interior scoring gives area points, area bonus and completion bonus", () => {
  assert.deepEqual(interiorScore([0, 0, 0, 0, 0], 45), { score: 0, allClean: false });
  assert.deepEqual(interiorScore([0.5, 0, 0, 0, 0], 30), { score: 50, allClean: false });
  assert.deepEqual(interiorScore([1, 0.2, 0, 0, 0], 30), { score: 170, allClean: false });
  // everything clean with 20 s left: 5*100 + 5*50 + 300 + 20*10
  assert.deepEqual(interiorScore([1, 1, 1, 1, 1], 20), { score: 1250, allClean: true });
  // the best possible run never exceeds the server cap
  assert.ok(interiorScore([1, 1, 1, 1, 1], 45).score <= GAME_RULES.interior.maxScore);
});
