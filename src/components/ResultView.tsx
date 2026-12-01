"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { GameId } from "@/lib/games";
import { fill, useI18n } from "@/i18n";
import { Foam } from "./Bubbles";
import { TrophyIcon } from "./Art";
import { Logo } from "./Logo";
import type { EndOpts, EndReason, SubmitState } from "./GameScreen";
import { LEVEL_RULES, type Level } from "@/lib/levels";
import { VoucherIcon } from "./Levels";
import type { BreakdownLine } from "@/games/verified";

const COLORS = ["#ffd500", "#22d3ee", "#ffffff", "#f472b6", "#2f9bff", "#a3e635"];
const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 7) * 0.22,
  color: COLORS[i % COLORS.length],
  dur: 2.2 + (i % 4) * 0.45,
  w: 6 + (i % 3) * 3,
}));
const BURST = Array.from({ length: 16 }, (_, i) => ({ a: (360 / 16) * i, d: 90 + (i % 3) * 30, color: COLORS[i % COLORS.length] }));

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      setV(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function ResultView({
  gameId,
  score,
  reason,
  breakdown,
  detail,
  level,
  submit,
  onRetrySubmit,
  onPlayAgain,
  onShowVoucher,
}: {
  gameId: GameId;
  score: number;
  reason: EndReason;
  breakdown?: BreakdownLine[];
  detail?: EndOpts["detail"];
  level: Level;
  submit: SubmitState;
  onRetrySubmit: () => void;
  onPlayAgain: () => void;
  onShowVoucher: () => void;
}) {
  const { t, num } = useI18n();
  const shown = useCountUp(score);
  const newBest = submit.kind === "saved" && submit.isNewBest;
  const title =
    reason === "crash"
      ? t.result.gameOver
      : reason === "complete"
        ? ((t.games[gameId] as { completeTitle?: string }).completeTitle ?? t.result.allClean)
        : score > 0
          ? t.result.greatJob
          : t.result.timeUp;

  return (
    <div
      className="relative flex flex-1 flex-col items-center overflow-y-auto overflow-x-hidden px-6 text-center [&>*]:shrink-0"
      style={{ touchAction: "pan-y" }}
    >
      {/* celebration */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {(score > 0 || newBest) &&
          CONFETTI.slice(0, newBest ? 26 : 14).map((c, i) => (
            <span
              key={i}
              className="absolute top-0 block rounded-sm"
              style={{
                left: `${c.left}%`,
                width: c.w,
                height: c.w * 1.4,
                background: c.color,
                animation: `confetti-fall ${c.dur}s ${c.delay}s ease-in ${newBest ? 2 : 1} both`,
              }}
            />
          ))}
      </div>

      <Logo className="relative mt-1 w-32 opacity-95" />
      <div className="relative mt-1 grid h-28 w-28 place-items-center">
        <div
          aria-hidden
          className={`absolute -inset-6 rounded-full ${newBest ? "opacity-100" : "opacity-50"}`}
          style={{
            background: "repeating-conic-gradient(rgba(255,213,0,0.28) 0 10deg, transparent 10deg 24deg)",
            maskImage: "radial-gradient(circle, #000 30%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(circle, #000 30%, transparent 70%)",
            animation: "rays-spin 12s linear infinite",
          }}
        />
        <div className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(255,213,0,0.35),transparent_70%)]" />
        <TrophyIcon className="animate-pop-in relative h-[72px] w-[72px] text-brand drop-shadow-[0_4px_12px_rgba(255,213,0,0.6)]" />
        {newBest && (
          <div aria-hidden className="absolute left-1/2 top-1/2">
            {BURST.map((b, i) => (
              <span
                key={i}
                className="absolute block h-2.5 w-2.5 rounded-full"
                style={{ background: b.color, ["--a" as string]: `${b.a}deg`, ["--d" as string]: `${b.d}px`, animation: "burst-out 0.9s ease-out both" }}
              />
            ))}
          </div>
        )}
      </div>
      <h2 className="relative text-4xl font-bold drop-shadow-[0_3px_0_rgba(0,0,0,0.6)]">{title}</h2>
      {reason === "crash" && <p className="relative text-white/70">{detail === "cone" ? t.result.crashedCone : t.result.crashed}</p>}

      <div className={`relative mt-4 w-full max-w-[270px] rounded-[28px] border-[3px] border-brand bg-black/40 px-6 py-3 ${newBest ? "animate-glow" : "glow-yellow"}`}>
        <div className="text-lg text-white/80">{t.result.yourScore}</div>
        <div aria-hidden className="text-6xl font-bold tabular-nums text-brand drop-shadow-[0_0_18px_rgba(255,213,0,0.45)]">
          {shown}
        </div>
        <span data-testid="final-score" className="sr-only">
          {score}
        </span>
        {newBest && (
          <div
            data-testid="new-best"
            className="absolute -right-4 -top-5 rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-500 to-aqua px-3 py-1 text-sm font-bold uppercase tracking-wide text-white shadow-lg"
            style={{ animation: "banner-in 0.6s 0.2s cubic-bezier(0.2,0.9,0.3,1.3) both" }}
          >
            ★ {t.result.newHighScore}
          </div>
        )}
      </div>

      <RewardNotice gameId={gameId} score={score} level={level} submit={submit} onShowVoucher={onShowVoucher} />

      {breakdown && breakdown.length > 1 && (
        <dl className="relative mt-3 w-full max-w-[270px] space-y-0.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-[15px]" data-testid="breakdown">
          {breakdown.map((b) => (
            <div key={b.key} className="flex justify-between gap-3">
              <dt className="text-white/70">{t.result.breakdown[b.key]}</dt>
              <dd className={`font-semibold tabular-nums ${b.value < 0 ? "text-red-300" : b.value > 0 ? "text-emerald-300" : "text-white/50"}`}>
                {b.value > 0 ? "+" : ""}
                {b.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="relative mt-3 min-h-[64px] w-full max-w-xs text-lg" aria-live="polite">
        {submit.kind === "saving" && <p className="animate-pulse text-white/70">{t.result.saving}</p>}
        {submit.kind === "saved" && (
          <div data-testid="saved" className="animate-pop-in space-y-2">
            {submit.best && (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-white/10 bg-white/5 px-2 py-1.5">
                  <div className="text-xs uppercase tracking-wide text-white/55">{t.result.yourBest}</div>
                  <div className="text-xl font-bold text-brand tabular-nums">{num(submit.best.bestScore)}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-2 py-1.5" data-testid="rank">
                  <div className="text-xs uppercase tracking-wide text-white/55">{t.result.leaderboardPos}</div>
                  <div className="text-xl font-bold text-brand tabular-nums">#{submit.best.rank}</div>
                </div>
              </div>
            )}
            <p className={`text-base font-semibold ${submit.isNewBest ? "text-emerald-300" : "text-white/75"}`}>
              {submit.isNewBest
                ? submit.previousBest !== null && submit.previousBest > 0
                  ? `★ ${fill(t.result.newBestWithPrevious, { n: num(submit.previousBest) })}`
                  : `★ ${submit.previousBest === null ? t.result.firstScore : t.result.newBest}`
                : `✓ ${t.result.saved}`}
            </p>
          </div>
        )}
        {submit.kind === "error" && (
          <div role="alert">
            <p className="text-red-300">
              {t.result.saveFailed} {t.errors[submit.code] ?? t.errors.generic}
            </p>
            {submit.canRetry && (
              <button type="button" onClick={onRetrySubmit} className="mt-1 font-semibold text-brand underline underline-offset-4">
                {t.result.retry}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative mt-3 w-full max-w-xs space-y-3">
        <button type="button" onClick={onPlayAgain} className="btn-primary btn-shine flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xl font-bold">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </svg>
          {t.result.playAgain}
        </button>
        <Link href="/games" className="btn-ghost flex w-full items-center justify-center gap-2 rounded-full py-3 text-lg font-semibold">
          {t.result.chooseAnother}
        </Link>
        <Link href={`/leaderboard?game=${gameId}`} className="flex items-center justify-center gap-2 py-1.5 text-lg font-medium text-brand underline-offset-4 active:underline">
          <TrophyIcon className="h-5 w-5" /> {t.result.viewLeaderboard}
        </Link>
      </div>
      <div className="min-h-3 flex-1" />
      <p className="relative pb-1 text-sm text-white/55">{t.result.thanks}</p>
      <Foam className="relative -mx-6 h-10 w-[calc(100%+3rem)] shrink-0" />
    </div>
  );
}

/** Level reached + voucher status under the score. */
function RewardNotice({
  gameId,
  score,
  level,
  submit,
  onShowVoucher,
}: {
  gameId: GameId;
  score: number;
  level: Level;
  submit: SubmitState;
  onShowVoucher: () => void;
}) {
  const { t, num } = useI18n();
  const reward = submit.kind === "saved" ? submit.reward : null;
  const rule = LEVEL_RULES[gameId];
  let body: React.ReactNode = null;
  if (reward?.status === "won" && reward.code) {
    body = (
      <button type="button" onClick={onShowVoucher} className="btn-primary flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-lg font-bold" data-testid="show-voucher">
        <VoucherIcon className="h-6 w-9" /> {t.reward.showMine}
      </button>
    );
  } else if (reward?.status === "already_won") {
    body = (
      <div className="space-y-1.5" data-testid="reward-already">
        <p className="text-[15px] leading-snug text-white/85">{t.reward.alreadyWon}</p>
        {reward.code && (
          <Link href="/voucher" className="inline-flex items-center gap-1.5 font-semibold text-brand underline underline-offset-4">
            <VoucherIcon className="h-5 w-8" /> {t.reward.showMine}
          </Link>
        )}
      </div>
    );
  } else if (reward?.status === "limit_reached") {
    body = <p className="text-[15px] leading-snug text-white/85">{t.reward.limit}</p>;
  } else if (reward?.status === "error") {
    body = <p className="text-[15px] leading-snug text-red-200">{t.reward.error}</p>;
  } else if (level < 3 && submit.kind !== "saving") {
    body = (
      <p className="text-[15px] font-semibold leading-snug text-aqua" data-testid="reward-missed">
        🎁 {rule.measure === "score" ? fill(t.levels.missedScore, { n: num(Math.max(0, rule.level3 - score)) }) : t.levels.missedSudoku}
      </p>
    );
  }
  return (
    <div className="relative mt-3 w-full max-w-[290px] space-y-2" data-testid="result-level">
      <div className="flex items-center justify-center gap-2">
        <span className="text-sm uppercase tracking-wide text-white/60">{t.levels.reached}</span>
        {([1, 2, 3] as Level[]).map((l) => (
          <span
            key={l}
            className={`grid h-8 w-8 place-items-center rounded-full text-base font-extrabold ${
              l <= level ? "bg-gradient-to-br from-brand to-orange-400 text-ink shadow-[0_0_12px_rgba(255,213,0,0.5)]" : "border border-white/20 text-white/35"
            }`}
          >
            {l}
          </span>
        ))}
      </div>
      {body}
    </div>
  );
}
