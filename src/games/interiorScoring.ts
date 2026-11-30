import { INTERIOR_POINTS } from "../lib/games";

export const REGION_DONE = 0.95;

/** Score for the Interior Cleaning Challenge. */
export function interiorScore(regionClean: number[], secondsLeft: number): { score: number; allClean: boolean } {
  let score = 0;
  for (const pct of regionClean) {
    score += Math.floor(Math.min(1, pct) * 100) * INTERIOR_POINTS.perRegionPercent;
    if (pct >= REGION_DONE) score += INTERIOR_POINTS.regionCleanBonus;
  }
  const allClean = regionClean.length > 0 && regionClean.every((p) => p >= REGION_DONE);
  if (allClean) score += INTERIOR_POINTS.completionBonus + Math.max(0, Math.floor(secondsLeft)) * INTERIOR_POINTS.perSecondLeft;
  return { score, allClean };
}
