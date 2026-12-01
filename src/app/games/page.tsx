"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
import { Bubbles, Foam } from "@/components/Bubbles";
import { GameCard } from "@/components/GameCard";
import { SoundToggle } from "@/components/Sound";
import { TrophyIcon } from "@/components/Art";
import { BackArrow } from "@/components/ScreenHeader";
import { GAME_IDS } from "@/lib/games";
import { usePlayer } from "@/lib/client/player";
import { useI18n } from "@/i18n";
import { VoucherBanner } from "@/components/VoucherBanner";
import { LanguageSwitch } from "@/components/LanguageSwitch";

export default function GamesPage() {
  const { t } = useI18n();
  const { player, ready } = usePlayer();
  const router = useRouter();

  useEffect(() => {
    if (ready && !player) router.replace("/");
  }, [ready, player, router]);

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden px-5 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="water-glow pointer-events-none absolute inset-x-0 bottom-0 h-96" />
      <Bubbles className="opacity-60" />
      <div className="relative flex items-center">
        <BackArrow href="/" label={t.play.back} />
        <Logo className="mx-auto w-[70%] max-w-[260px]" />
        <SoundToggle />
      </div>
      <LanguageSwitch className="relative mx-auto mt-3" />
      <h1 className="relative mt-4 text-center text-3xl font-semibold">{t.select.title}</h1>
      {player && (
        <p className="relative mt-1 text-center text-lg text-white/70">
          {t.select.hello}, <span className="font-semibold text-brand">{player.displayName}</span>!
        </p>
      )}
      <VoucherBanner className="mt-5" />
      <section className="relative mt-5 space-y-4">
        {GAME_IDS.map((id) => (
          <GameCard key={id} id={id} featured={id === "memory_match"} href={`/play/${id}`} />
        ))}
      </section>
      <Link href="/leaderboard" className="btn-ghost relative mt-6 flex items-center justify-center gap-2 rounded-full py-3.5 text-xl font-semibold">
        <TrophyIcon className="h-6 w-6 text-brand" />
        {t.select.leaderboard}
      </Link>
      <div className="flex-1" />
      <Foam className="relative -mx-5 mt-8 h-14 w-[calc(100%+2.5rem)]" />
    </main>
  );
}
