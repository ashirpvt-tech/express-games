"use client";
import Link from "next/link";
import type { GameId } from "@/lib/games";
import { t } from "@/i18n";
import { Foam } from "./Bubbles";
import { TrophyIcon } from "./Art";
import type { EndReason, SubmitState } from "./GameScreen";

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 6) * 0.25,
  color: ["#ffd500", "#22d3ee", "#ffffff", "#f472b6", "#2f9bff"][i % 5],
  dur: 2.4 + (i % 4) * 0.4,
}));

export function ResultView({
  gameId,
  score,
  reason,
  submit,
  onRetrySubmit,
  onPlayAgain,
}: {
  gameId: GameId;
  score: number;
  reason: EndReason;
  submit: SubmitState;
  onRetrySubmit: () => void;
  onPlayAgain: () => void;
}) {
  const title = reason === "crash" ? t.result.gameOver : score > 0 ? t.result.greatJob : t.result.timeUp;
  return (
    <div className="relative flex flex-1 flex-col items-center overflow-hidden px-6 text-center">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {score > 0 &&
          CONFETTI.map((c, i) => (
            <span
              key={i}
              className="absolute top-0 block h-3 w-2 rounded-sm"
              style={{ left: `${c.left}%`, background: c.color, animation: `confetti-fall ${c.dur}s ${c.delay}s ease-in both` }}
            />
          ))}
      </div>

      <div className="relative mt-4 grid h-28 w-28 place-items-center rounded-full bg-[radial-gradient(circle,rgba(255,213,0,0.35),transparent_70%)]">
        <TrophyIcon className="animate-pop-in h-20 w-20 text-brand drop-shadow-[0_4px_12px_rgba(255,213,0,0.6)]" />
      </div>
      <h2 className="relative mt-1 text-4xl font-bold">{title}</h2>

      <div className="relative mt-5 w-full max-w-[260px] rounded-[28px] border-[3px] border-brand px-6 py-3 glow-yellow">
        <div className="text-lg text-white/80">{t.result.yourScore}</div>
        <div data-testid="final-score" className="animate-pop-in text-6xl font-bold tabular-nums text-brand">
          {score}
        </div>
      </div>

      <div className="relative mt-4 min-h-[56px] text-lg" aria-live="polite">
        {submit.kind === "saving" && <p className="text-white/70">{t.result.saving}</p>}
        {submit.kind === "saved" && (
          <div data-testid="saved">
            <p className="font-semibold text-emerald-300">{submit.isNewBest ? `★ ${t.result.newBest}` : `✓ ${t.result.saved}`}</p>
            {submit.best && (
              <p className="text-white/80">
                {t.result.yourBest}: <span className="font-semibold text-brand">{submit.best.bestScore}</span> · {t.result.rank}{" "}
                <span className="font-semibold text-brand">#{submit.best.rank}</span>
              </p>
            )}
          </div>
        )}
        {submit.kind === "error" && (
          <div role="alert">
            <p className="text-red-300">
              {t.result.saveFailed} {submit.message}
            </p>
            {submit.canRetry && (
              <button type="button" onClick={onRetrySubmit} className="mt-1 font-semibold text-brand underline underline-offset-4">
                {t.result.retry}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative mt-2 w-full max-w-xs space-y-3">
        <button type="button" onClick={onPlayAgain} className="btn-primary flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xl font-bold">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </svg>
          {t.result.playAgain}
        </button>
        <Link href="/games" className="btn-ghost flex w-full items-center justify-center gap-2 rounded-full py-3 text-lg font-semibold">
          {t.result.backToGames}
        </Link>
        <Link href={`/leaderboard?game=${gameId}`} className="block py-2 text-lg font-medium text-brand underline-offset-4 active:underline">
          🏆 {t.result.viewLeaderboard}
        </Link>
      </div>
      <div className="flex-1" />
      <Foam className="relative -mx-6 h-12 w-[calc(100%+3rem)]" />
    </div>
  );
}
