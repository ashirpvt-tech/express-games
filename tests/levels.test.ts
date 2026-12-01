import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAME_IDS, GAME_RULES } from "../src/lib/games";
import { LEVEL_RULES, REWARD_MIN_SCORE, earnsReward, levelFor, levelProgress, normalizeRewardCode } from "../src/lib/levels";
import { memoryScore } from "../src/games/memoryEngine";
import { sudokuScore } from "../src/games/sudokuEngine";

test("reward thresholds match the database migration", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261202000000_rewards.sql", import.meta.url), "utf8");
  for (const id of GAME_IDS) {
    const m = sql.match(new RegExp(`\\('${id}',\\s*(\\d+)\\)`));
    assert.ok(m, `${id} missing in reward_rules`);
    assert.equal(Number(m[1]), REWARD_MIN_SCORE[id], id);
  }
});

test("Level 3 in the game is exactly what earns the voucher", () => {
  for (const id of GAME_IDS) {
    const r = LEVEL_RULES[id];
    assert.ok(r.level2 < r.level3, id);
    if (r.measure === "score") {
      assert.equal(REWARD_MIN_SCORE[id], r.level3, id);
      assert.equal(levelFor(id, r.level3, 0), 3);
      assert.equal(levelFor(id, r.level3 - 1, 0), 2);
      assert.equal(levelFor(id, r.level2 - 1, 0), 1);
      // reachable within the anti-cheat limits
      assert.ok(r.level3 <= GAME_RULES[id].maxScore, id);
      assert.equal(r.level3 % GAME_RULES[id].scoreStep, 0, id);
    }
  }
});

test("Sudoku: any solved puzzle reaches Level 3, unsolved never does", () => {
  assert.equal(levelFor("sudoku", 0, 0.49), 1);
  assert.equal(levelFor("sudoku", 0, 0.5), 2);
  assert.equal(levelFor("sudoku", 0, 1), 3);
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    const solvedSlow = sudokuScore({ difficulty, solved: true, seconds: 600, hints: 3, mistakes: 99 });
    assert.ok(earnsReward("sudoku", solvedSlow.score), difficulty);
    assert.equal(earnsReward("sudoku", sudokuScore({ difficulty, solved: false, seconds: 100, hints: 0, mistakes: 0 }).score), false);
  }
});

test("Memory: six pairs reach Level 3", () => {
  const six = memoryScore({ pairs: 6, moves: 20, complete: false }, 45);
  const five = memoryScore({ pairs: 5, moves: 20, complete: false }, 45);
  assert.ok(earnsReward("memory_match", six.score));
  assert.equal(earnsReward("memory_match", five.score), false);
});

test("level progress bar", () => {
  assert.equal(levelProgress("snake", 0, 0), 0);
  assert.equal(levelProgress("snake", 30, 0), 0.5);
  assert.equal(levelProgress("snake", 60, 0), 0);
  assert.equal(levelProgress("snake", 105, 0), 0.5);
  assert.equal(levelProgress("snake", 500, 0), 1);
});

test("voucher codes are normalised for staff input", () => {
  assert.equal(normalizeRewardCode("we-7kq2-m9xa"), "WE-7KQ2-M9XA");
  assert.equal(normalizeRewardCode("7KQ2 M9XA"), "WE-7KQ2-M9XA");
  assert.equal(normalizeRewardCode("WE7KQ2M9XA"), "WE-7KQ2-M9XA");
  assert.equal(normalizeRewardCode("WE-7KQ2-M9X0"), null); // 0 is not used
  assert.equal(normalizeRewardCode("WE-7KQ2"), null);
  assert.equal(normalizeRewardCode(42), null);
});
