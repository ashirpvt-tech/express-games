// WaschEngel Sudoku: generator, solver and scoring. Shared by the browser and
// the server (the server re-creates the puzzle from the session id and checks
// the submitted grid against its unique solution).
import { hashSeed, seededRandom, shuffleInPlace } from "../lib/seededRandom";

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export function isDifficulty(v: unknown): v is Difficulty {
  return typeof v === "string" && (DIFFICULTIES as readonly string[]).includes(v);
}

/** Empty cells to aim for (81 - givens). Easy 41 givens, Medium 33, Hard 27. */
export const TARGET_BLANKS: Record<Difficulty, number> = { easy: 40, medium: 48, hard: 54 };

export const SUDOKU_LIMIT_SECONDS = 600;
export const SUDOKU_MAX_HINTS = 3;
/** Faster than this (server clock) is not humanly possible on a phone. */
export const SUDOKU_MIN_SECONDS = 30;

export const SUDOKU_SCORING = {
  base: { easy: 400, medium: 800, hard: 1200 } as Record<Difficulty, number>,
  /** Points per second left on the 10 minute clock. */
  perSecondLeft: { easy: 1, medium: 1.5, hard: 2 } as Record<Difficulty, number>,
  hintPenalty: 100,
  mistakePenalty: 25,
  /** A solved puzzle always earns at least this share of the base points. */
  minShare: 0.25,
} as const;

/** A grid is 81 numbers, row by row, 0 = empty. */
export type Grid = number[];

const ALL = 0x3fe; // bits 1..9

export function rowOf(i: number) {
  return Math.floor(i / 9);
}
export function colOf(i: number) {
  return i % 9;
}
export function boxOf(i: number) {
  return Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);
}

function popcount(n: number) {
  let c = 0;
  while (n) {
    n &= n - 1;
    c++;
  }
  return c;
}

/** True if the two cells share a row, column or box. */
export function sees(a: number, b: number) {
  return a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b));
}

/**
 * Backtracking search with "fewest candidates first". Calls onSolution for
 * each solution found; stops when it returns true. Returns false if the
 * givens already conflict.
 */
function search(start: Grid, onSolution: (g: Grid) => boolean, rnd?: () => number): boolean {
  const g = start.slice();
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!v) continue;
    const bit = 1 << v;
    const r = rowOf(i), c = colOf(i), b = boxOf(i);
    if (rows[r] & bit || cols[c] & bit || boxes[b] & bit) return false;
    rows[r] |= bit;
    cols[c] |= bit;
    boxes[b] |= bit;
  }
  const step = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = ALL & ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]);
      const n = popcount(mask);
      if (n === 0) return false;
      if (n < bestCount) {
        best = i;
        bestMask = mask;
        bestCount = n;
        if (n === 1) break;
      }
    }
    if (best < 0) return onSolution(g.slice());
    const digits: number[] = [];
    for (let v = 1; v <= 9; v++) if (bestMask & (1 << v)) digits.push(v);
    if (rnd) shuffleInPlace(digits, rnd);
    const r = rowOf(best), c = colOf(best), b = boxOf(best);
    for (const v of digits) {
      const bit = 1 << v;
      g[best] = v;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (step()) return true;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      g[best] = 0;
    }
    return false;
  };
  step();
  return true;
}

/** Number of solutions, counting at most `limit`. */
export function countSolutions(grid: Grid, limit = 2): number {
  let n = 0;
  search(grid, () => ++n >= limit);
  return n;
}

export function solve(grid: Grid): Grid | null {
  let found: Grid | null = null;
  search(grid, (g) => {
    found = g;
    return true;
  });
  return found;
}

export interface Puzzle {
  difficulty: Difficulty;
  puzzle: Grid;
  solution: Grid;
}

/** Deterministic: the same seed text always gives the same puzzle. */
export function generatePuzzle(seedText: string, difficulty: Difficulty): Puzzle {
  const rnd = seededRandom(hashSeed(`sudoku:${difficulty}:${seedText}`));
  let best: Puzzle | null = null;
  let bestBlanks = -1;
  // A random dig almost always reaches the target; retry a few times if not.
  for (let attempt = 0; attempt < 4; attempt++) {
    let solution: Grid = [];
    search(new Array(81).fill(0), (g) => {
      solution = g;
      return true;
    }, rnd);
    const puzzle = solution.slice();
    const order = shuffleInPlace(Array.from({ length: 81 }, (_, i) => i), rnd);
    let blanks = 0;
    for (const i of order) {
      if (blanks >= TARGET_BLANKS[difficulty]) break;
      const keep = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) === 1) blanks++;
      else puzzle[i] = keep;
    }
    if (blanks > bestBlanks) {
      best = { difficulty, puzzle, solution };
      bestBlanks = blanks;
    }
    if (blanks >= TARGET_BLANKS[difficulty]) break;
  }
  return best!;
}

export function gridToString(g: Grid): string {
  return g.map((v) => (v >= 1 && v <= 9 ? String(v) : "0")).join("");
}

export function gridFromString(s: unknown): Grid | null {
  if (typeof s !== "string" || !/^[0-9]{81}$/.test(s)) return null;
  return Array.from(s, (ch) => Number(ch));
}

export interface SudokuResult {
  score: number;
  solved: boolean;
  base: number;
  timeBonus: number;
  hintPenalty: number;
  mistakePenalty: number;
}

export function sudokuScore(opts: { difficulty: Difficulty; solved: boolean; seconds: number; hints: number; mistakes: number }): SudokuResult {
  const { difficulty, solved } = opts;
  if (!solved) return { score: 0, solved: false, base: 0, timeBonus: 0, hintPenalty: 0, mistakePenalty: 0 };
  const s = SUDOKU_SCORING;
  const seconds = Math.max(0, Math.min(SUDOKU_LIMIT_SECONDS, Math.floor(opts.seconds)));
  const base = s.base[difficulty];
  const timeBonus = Math.floor(((SUDOKU_LIMIT_SECONDS - seconds) * s.perSecondLeft[difficulty]) / 5) * 5;
  const hintPenalty = Math.max(0, Math.min(SUDOKU_MAX_HINTS, Math.floor(opts.hints))) * s.hintPenalty;
  const mistakePenalty = Math.max(0, Math.floor(opts.mistakes)) * s.mistakePenalty;
  const floor = Math.round((base * s.minShare) / 5) * 5;
  const score = Math.max(floor, base + timeBonus - hintPenalty - mistakePenalty);
  return { score, solved: true, base, timeBonus, hintPenalty, mistakePenalty };
}

/** The grid is solved when it matches the givens and equals the solution. */
export function isSolved(puzzle: Grid, solution: Grid, grid: Grid): boolean {
  for (let i = 0; i < 81; i++) {
    if (puzzle[i] && grid[i] !== puzzle[i]) return false;
    if (grid[i] !== solution[i]) return false;
  }
  return true;
}
