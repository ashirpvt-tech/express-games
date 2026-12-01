"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ScreenHeader } from "@/components/ScreenHeader";
import { VoucherTicket } from "@/components/RewardView";
import { Bubbles, Foam } from "@/components/Bubbles";
import { usePlayer } from "@/lib/client/player";
import { isActive, useMyRewards } from "@/lib/client/rewards";
import { isGameId } from "@/lib/games";
import { useI18n } from "@/i18n";

// The player's vouchers: show this screen at the counter.
export default function VoucherPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { player, ready } = usePlayer();
  const { state, retry } = useMyRewards(player);

  useEffect(() => {
    if (ready && !player) router.replace("/");
  }, [ready, player, router]);

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden">
      <div className="water-glow pointer-events-none absolute inset-x-0 bottom-0 h-96" />
      <Bubbles className="opacity-40" />
      <ScreenHeader title={t.reward.myVouchers} backHref="/games" backLabel={t.play.back} />
      <div className="relative flex flex-1 flex-col items-center gap-5 px-5 pb-6 text-center">
        {state.kind === "loading" && <p className="mt-10 animate-pulse text-white/70">{t.reward.loading}</p>}
        {state.kind === "error" && (
          <div className="mt-10" role="alert">
            <p className="text-red-300">{t.reward.loadError} {t.errors[state.code] ?? ""}</p>
            <button type="button" onClick={retry} className="mt-2 font-semibold text-brand underline underline-offset-4">
              {t.leaderboard.retry}
            </button>
          </div>
        )}
        {state.kind === "ready" && state.rewards.length === 0 && (
          <div className="mt-10 space-y-4">
            <p className="text-lg text-white/80">{t.reward.none}</p>
            <Link href="/games" className="btn-primary inline-block rounded-full px-8 py-3 text-xl font-bold">
              {t.reward.playNow}
            </Link>
          </div>
        )}
        {state.kind === "ready" &&
          state.rewards.map((r, i) => {
            const active = isActive(r, state.now);
            return (
              <div key={r.code} className="flex w-full flex-col items-center gap-3">
                <VoucherTicket
                  code={r.code}
                  playerName={player?.displayName}
                  gameName={isGameId(r.gameId) ? t.games[r.gameId].name : undefined}
                  expiresAt={r.expiresAt}
                  redeemedAt={r.redeemedAt}
                  expired={!r.redeemedAt && !active}
                  animate={i === 0}
                />
                {active && (
                  <p className="max-w-[330px] rounded-2xl border-2 border-aqua/60 bg-aqua/10 px-3 py-2 text-[16px] font-semibold leading-snug">
                    🧾 {t.reward.show}
                  </p>
                )}
              </div>
            );
          })}
        <div className="flex-1" />
        <Link href="/games" className="btn-ghost w-full max-w-xs rounded-full py-3 text-lg font-semibold">
          {t.reward.back}
        </Link>
      </div>
      <Foam className="relative h-10 w-full shrink-0" />
    </main>
  );
}
