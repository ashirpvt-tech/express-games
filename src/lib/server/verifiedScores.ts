import "server-only";
import { GAME_RULES } from "../games";
import { createSetup, scoreVerified, type VerifiedGameId } from "@/games/verified";
import { SUDOKU_MIN_SECONDS, generatePuzzle } from "@/games/sudokuEngine";
import { StoreError } from "./types";

/** Seconds between the server issuing a session and the game clock starting (3-2-1 countdown + network). */
const START_GRACE_SECONDS = 8;

/**
 * Recompute the score of a Memory Match / Sudoku attempt on the server.
 * The browser's own score is ignored; only its proof (taps / grid) counts.
 */
export function verifyAttempt(
  gameId: VerifiedGameId,
  sessionId: string,
  proof: unknown,
  clientDurationSeconds: number,
  elapsedSeconds: number,
): { score: number; durationSeconds: number } {
  const limit = GAME_RULES[gameId].durationSeconds;
  // Time used for bonuses: never less than the server clock allows.
  const durationSeconds = Math.min(limit, Math.max(Math.floor(clientDurationSeconds), Math.floor(elapsedSeconds) - START_GRACE_SECONDS, 0));

  let result;
  if (gameId === "sudoku") {
    const difficulty = (proof as { difficulty?: unknown } | null)?.difficulty;
    const setup = createSetup("sudoku", sessionId, difficulty);
    if (setup.kind !== "sudoku" || setup.difficulty !== difficulty) throw new StoreError("implausible_score");
    const { solution } = generatePuzzle(sessionId, setup.difficulty);
    result = scoreVerified(setup, proof, durationSeconds, solution);
    if (result?.complete && elapsedSeconds < SUDOKU_MIN_SECONDS) throw new StoreError("implausible_score");
  } else {
    result = scoreVerified(createSetup("memory_match", sessionId), proof, durationSeconds);
  }
  if (!result) throw new StoreError("implausible_score");
  return { score: result.score, durationSeconds };
}
