import { test } from "node:test";
import assert from "node:assert/strict";
import { MEMORY_ITEMS, memoryLayout, memoryScore, replayMemory } from "../src/games/memoryEngine";
import {
  DIFFICULTIES,
  TARGET_BLANKS,
  countSolutions,
  generatePuzzle,
  gridToString,
  solve,
  sudokuScore,
  rowOf,
  colOf,
  boxOf,
} from "../src/games/sudokuEngine";
import { createSetup, scoreVerified } from "../src/games/verified";
import { GAME_IDS, GAME_RULES } from "../src/lib/games";
import { checkScore } from "../src/lib/validation";

const sid = (n: number) => `0000000${n}-1111-4222-8333-444444444444`.slice(-36);

/** Perfect play: tap each pair in order. */
function perfectFlips(layout: number[]) {
  const flips: number[] = [];
  for (let item = 0; item < 8; item++) layout.forEach((v, i) => v === item && flips.push(i));
  return flips;
}

// ------------------------------------------------------------------ order + ids
test("home screen order: Memory Match, Sudoku, then the original three (ids unchanged)", () => {
  assert.deepEqual(GAME_IDS, ["memory_match", "sudoku", "snake", "bubble", "interior"]);
  assert.equal(GAME_RULES.snake.durationSeconds, 60);
  assert.equal(GAME_RULES.bubble.maxScore, 1800);
  assert.equal(GAME_RULES.interior.flatBonus, 900);
});

// ------------------------------------------------------------------ Memory Match
test("memory layout: 16 cards, every item exactly twice, deterministic per session, shuffled between sessions", () => {
  const a = memoryLayout(sid(1));
  assert.equal(a.length, 16);
  for (let k = 0; k < MEMORY_ITEMS.length; k++) assert.equal(a.filter((v) => v === k).length, 2);
  assert.deepEqual(memoryLayout(sid(1)), a);
  const distinct = new Set(Array.from({ length: 30 }, (_, i) => memoryLayout(sid(i)).join(",")));
  assert.ok(distinct.size >= 29, `layouts should differ, got ${distinct.size}/30`);
});

test("memory replay: matches, misses, moves and impossible logs", () => {
  const layout = memoryLayout(sid(2));
  const perfect = perfectFlips(layout);
  assert.deepEqual(replayMemory(layout, perfect), { pairs: 8, moves: 8, complete: true });

  // a failed move first: two different items
  const a = layout.indexOf(0);
  const b = layout.indexOf(1);
  assert.deepEqual(replayMemory(layout, [a, b]), { pairs: 0, moves: 1, complete: false });
  assert.deepEqual(replayMemory(layout, [a, b, ...perfect]), { pairs: 8, moves: 9, complete: true });
  // trailing single tap is fine
  assert.deepEqual(replayMemory(layout, [a]), { pairs: 0, moves: 0, complete: false });

  assert.equal(replayMemory(layout, [a, a]), null, "same card twice");
  const p0 = perfect.slice(0, 2);
  assert.equal(replayMemory(layout, [...p0, p0[0], b]), null, "re-opening a matched card");
  assert.equal(replayMemory(layout, [...perfect, a, b]), null, "playing on after finishing");
  assert.equal(replayMemory(layout, [99, 1]), null);
  assert.equal(replayMemory(layout, "nope"), null);
  assert.equal(replayMemory(layout, new Array(202).fill(0)), null);
});

test("memory scoring: 100 per pair, time bonus and few-moves bonus only on completion", () => {
  assert.equal(memoryScore({ pairs: 3, moves: 10, complete: false }, 45).score, 300);
  // 8 pairs, 12 moves, 30 s used: 800 + 15*10 + (24-12)*10
  assert.deepEqual(memoryScore({ pairs: 8, moves: 12, complete: true }, 30), { score: 1070, pairPoints: 800, timeBonus: 150, moveBonus: 120 });
  // many moves: no move bonus, never negative
  assert.equal(memoryScore({ pairs: 8, moves: 40, complete: true }, 45).score, 800);
  // best possible stays inside the database limit
  const best = memoryScore({ pairs: 8, moves: 8, complete: true }, 0).score;
  assert.ok(best <= GAME_RULES.memory_match.maxScore);
  assert.equal(best % GAME_RULES.memory_match.scoreStep, 0);
});

test("memory verified score: ignores what the browser claims and passes the database checks", () => {
  const setup = createSetup("memory_match", sid(3));
  assert.equal(setup.kind, "memory");
  if (setup.kind !== "memory") return;
  const r = scoreVerified(setup, { flips: perfectFlips(setup.layout) }, 20)!;
  assert.equal(r.complete, true);
  assert.equal(r.score, 800 + 25 * 10 + 16 * 10);
  assert.deepEqual(checkScore("memory_match", r.score, 20, 25), { ok: true });
  // flips from another session's layout do not complete this one
  const other = createSetup("memory_match", sid(4));
  if (other.kind !== "memory") return;
  const forged = scoreVerified(setup, { flips: perfectFlips(other.layout) }, 20);
  assert.ok(forged === null || forged.score < r.score);
  assert.equal(scoreVerified(setup, { flips: [0, 0] }, 20), null);
  assert.equal(scoreVerified(setup, null, 20), null);
});

// ------------------------------------------------------------------ Sudoku
function isValidSolution(g: number[]) {
  for (let k = 0; k < 9; k++) {
    const row = new Set<number>(), col = new Set<number>(), box = new Set<number>();
    for (let i = 0; i < 81; i++) {
      if (rowOf(i) === k) row.add(g[i]);
      if (colOf(i) === k) col.add(g[i]);
      if (boxOf(i) === k) box.add(g[i]);
    }
    if (row.size !== 9 || col.size !== 9 || box.size !== 9 || [...row].some((v) => v < 1 || v > 9)) return false;
  }
  return true;
}

test("sudoku: valid puzzles with exactly one solution for Easy, Medium and Hard", () => {
  for (const d of DIFFICULTIES) {
    for (let n = 0; n < 25; n++) {
      const p = generatePuzzle(sid(n), d);
      assert.ok(isValidSolution(p.solution), "solution obeys the rules");
      assert.equal(countSolutions(p.puzzle, 3), 1, `${d} #${n} unique`);
      assert.deepEqual(solve(p.puzzle), p.solution);
      // givens are part of the solution
      p.puzzle.forEach((v, i) => v && assert.equal(v, p.solution[i]));
      assert.equal(p.puzzle.filter((v) => v === 0).length, TARGET_BLANKS[d]);
    }
  }
  // harder = fewer givens
  assert.ok(TARGET_BLANKS.easy < TARGET_BLANKS.medium && TARGET_BLANKS.medium < TARGET_BLANKS.hard);
  // deterministic per session, different between sessions
  assert.deepEqual(generatePuzzle(sid(1), "easy"), generatePuzzle(sid(1), "easy"));
  assert.notDeepEqual(generatePuzzle(sid(1), "easy").puzzle, generatePuzzle(sid(2), "easy").puzzle);
});

test("sudoku: an independent brute-force count agrees on uniqueness", () => {
  // plain backtracking without the candidate heuristic
  const count = (g: number[], limit: number): number => {
    const i = g.indexOf(0);
    if (i < 0) return 1;
    let n = 0;
    for (let v = 1; v <= 9 && n < limit; v++) {
      let ok = true;
      for (let k = 0; k < 81 && ok; k++) {
        if (g[k] === v && (rowOf(k) === rowOf(i) || colOf(k) === colOf(i) || boxOf(k) === boxOf(i))) ok = false;
      }
      if (!ok) continue;
      g[i] = v;
      n += count(g, limit - n);
      g[i] = 0;
    }
    return n;
  };
  for (let n = 0; n < 3; n++) assert.equal(count(generatePuzzle(sid(n), "medium").puzzle.slice(), 2), 1);
});

test("sudoku scoring: difficulty, time, hints and mistakes", () => {
  assert.equal(sudokuScore({ difficulty: "easy", solved: false, seconds: 100, hints: 0, mistakes: 0 }).score, 0);
  // easy, 5 min: 400 + 300*1
  assert.equal(sudokuScore({ difficulty: "easy", solved: true, seconds: 300, hints: 0, mistakes: 0 }).score, 700);
  // medium, 5 min: 800 + 300*1.5
  assert.equal(sudokuScore({ difficulty: "medium", solved: true, seconds: 300, hints: 0, mistakes: 0 }).score, 1250);
  // hard, 5 min, 2 hints, 3 mistakes: 1200 + 600 - 200 - 75
  assert.equal(sudokuScore({ difficulty: "hard", solved: true, seconds: 300, hints: 2, mistakes: 3 }).score, 1525);
  // floor for a solved puzzle: 25% of base
  assert.equal(sudokuScore({ difficulty: "easy", solved: true, seconds: 600, hints: 3, mistakes: 40 }).score, 100);
  const max = sudokuScore({ difficulty: "hard", solved: true, seconds: 0, hints: 0, mistakes: 0 }).score;
  assert.equal(max, GAME_RULES.sudoku.maxScore);
  for (const d of DIFFICULTIES) {
    for (const s of [0, 37, 299, 600]) {
      const v = sudokuScore({ difficulty: d, solved: true, seconds: s, hints: 1, mistakes: 1 }).score;
      assert.equal(v % GAME_RULES.sudoku.scoreStep, 0);
      assert.deepEqual(checkScore("sudoku", v, s, s + 5), { ok: true });
    }
  }
});

test("sudoku verified score: only a correctly completed grid scores", () => {
  const setup = createSetup("sudoku", sid(5), "medium");
  assert.equal(setup.kind, "sudoku");
  if (setup.kind !== "sudoku") return;
  const { solution, puzzle } = generatePuzzle(sid(5), "medium");
  assert.equal(setup.puzzle, gridToString(puzzle));
  const good = { difficulty: "medium", grid: gridToString(solution), hints: 1, mistakes: 2 };
  const r = scoreVerified(setup, good, 300)!;
  assert.equal(r.complete, true);
  assert.equal(r.score, 800 + 450 - 100 - 50);

  // incomplete grid: 0 points
  assert.equal(scoreVerified(setup, { ...good, grid: setup.puzzle }, 300)!.score, 0);
  // valid-looking but wrong grid (two numbers swapped): 0 points
  const swapped = solution.slice();
  const i = solution.findIndex((_, k) => puzzle[k] === 0);
  const j = solution.findIndex((_, k) => k > i && puzzle[k] === 0 && rowOf(k) === rowOf(i));
  [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
  assert.equal(scoreVerified(setup, { ...good, grid: gridToString(swapped) }, 300)!.score, 0);
  // another puzzle's solution does not count
  assert.equal(scoreVerified(setup, { ...good, grid: gridToString(generatePuzzle(sid(6), "medium").solution) }, 300)!.score, 0);
  // claiming another difficulty, too many hints or junk is rejected
  assert.equal(scoreVerified(setup, { ...good, difficulty: "hard" }, 300), null);
  assert.equal(scoreVerified(setup, { ...good, hints: 4 }, 300), null);
  assert.equal(scoreVerified(setup, { ...good, grid: "1".repeat(80) }, 300), null);
  assert.equal(scoreVerified(setup, { ...good, mistakes: -1 }, 300), null);
});
