"use client";
import Link from "next/link";
import { useI18n } from "@/i18n";
import { usePlayer } from "@/lib/client/player";
import { isActive, useMyRewards } from "@/lib/client/rewards";
import { VoucherIcon } from "./Levels";

/** Home / game list: reminds a player of an unused voucher. */
export function VoucherBanner({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const { player } = usePlayer();
  const { state } = useMyRewards(player);
  if (!player || state.kind !== "ready") return null;
  const active = state.rewards.find((r) => isActive(r, state.now));
  if (!active) return null;
  return (
    <Link
      href="/voucher"
      data-testid="voucher-banner"
      className={`animate-pop-in relative flex items-center gap-3 overflow-hidden rounded-2xl border-2 border-brand bg-gradient-to-r from-brand/25 to-aqua/15 px-3 py-2.5 shadow-[0_0_22px_rgba(255,213,0,0.3)] active:scale-[0.98] ${className}`}
    >
      <VoucherIcon className="animate-float h-10 w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-bold leading-tight text-white">{t.reward.bannerTitle}</div>
        <div className="font-mono text-[15px] font-bold tracking-wider text-brand">{active.code}</div>
      </div>
      <span className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-sm font-bold text-ink">{t.reward.bannerShow}</span>
    </Link>
  );
}
