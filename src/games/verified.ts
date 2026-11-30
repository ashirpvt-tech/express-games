// "Verified" games: the score is never taken from the browser. The server
// issues the layout/puzzle for each session, the browser sends back a proof
// (Memory: the taps, Sudoku: the finished grid) and the server recomputes the
// score with the same functions the browser uses for display.
import { MEMORY_SECONDS, memoryLayout, memoryScore, replayMemory } from "./memoryEngine";
import {
  SUDOKU_LIMIT_SECONDS,
  SUDOKU_MAX_HINTS,
  generatePuzzle,
  gridFromString,
  gridToString,
  isDifficulty,
  isSolved,
  solve,
  sudokuScore,
  type Difficulty,
} from "./sudokuEngine";

export type VerifiedGameId = "memory_match" | "sudoku";

export function isVerifiedGame(id: unknown): id is VerifiedGameId {
  return id === "memory_match" || id === "sudoku";
}

export type GameSetup =
  | { kind: "memory"; layout: number[] }
  | { kind: "sudoku"; difficulty: Difficulty; puzzle: string };

export type MemoryProof = { flips: number[] };
export type SudokuProof = { difficulty: Difficulty; grid: string; hints: number; mistakes: number };
export type GameProof = MemoryProof | SudokuProof;

export interface BreakdownLine {
  key: "pairs" | "timeBonus" | "moveBonus" | "base" | "hints" | "mistakes";
  value: number;
}

export interface VerifiedResult {
  score: number;
  complete: boolean;
  breakdown: BreakdownLine[];
}

/** Server side: what the player gets for this session. */
export function createSetup(gameId: VerifiedGameId, sessionId: string, variant?: unknown): GameSetup {
  if (gameId === "memory_match") return { kind: "memory", layout: memoryLayout(sessionId) };
  const difficulty: Difficulty = isDifficulty(variant) ? variant : "easy";
  return { kind: "sudoku", difficulty, puzzle: gridToString(generatePuzzle(sessionId, difficulty).puzzle) };
}

function isInt(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

/**
 * Score a proof against a setup. Returns null when the proof is malformed or
 * impossible. `solution` can be passed when already known (server).
 */
export function scoreVerified(setup: GameSetup, proof: unknown, secondsUsed: number, solution?: number[]): VerifiedResult | null {
  if (!proof || typeof proof !== "object") return null;
  const p = proof as Record<string, unknown>;
  if (setup.kind === "memory") {
    const replay = replayMemory(setup.layout, p.flips);
    if (!replay) return null;
    const r = memoryScore(replay, Math.min(MEMORY_SECONDS, secondsUsed));
    const breakdown: BreakdownLine[] = [{ key: "pairs", value: r.pairPoints }];
    if (replay.complete) breakdown.push({ key: "timeBonus", value: r.timeBonus }, { key: "moveBonus", value: r.moveBonus });
    return { score: r.score, complete: replay.complete, breakdown };
  }
  if (p.difficulty !== setup.difficulty) return null;
  if (!isInt(p.hints, 0, SUDOKU_MAX_HINTS) || !isInt(p.mistakes, 0, 999)) return null;
  const puzzle = gridFromString(setup.puzzle);
  const grid = gridFromString(p.grid);
  if (!puzzle || !grid) return null;
  const sol = solution ?? solve(puzzle);
  if (!sol) return null;
  const solved = isSolved(puzzle, sol, grid);
  const r = sudokuScore({
    difficulty: setup.difficulty,
    solved,
    seconds: Math.min(SUDOKU_LIMIT_SECONDS, secondsUsed),
    hints: p.hints,
    mistakes: p.mistakes,
  });
  const breakdown: BreakdownLine[] = solved
    ? [
        { key: "base", value: r.base },
        { key: "timeBonus", value: r.timeBonus },
        { key: "hints", value: -r.hintPenalty },
        { key: "mistakes", value: -r.mistakePenalty },
      ]
    : [];
  return { score: r.score, complete: solved, breakdown };
}
