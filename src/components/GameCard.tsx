"use client";
import Link from "next/link";
import type { GameId } from "@/lib/games";
import { GAME_RULES } from "@/lib/games";
import { t } from "@/i18n";
import { BubbleIcon, SnakeIcon, SpongeIcon } from "./Art";

const THEME: Record<GameId, { icon: typeof SnakeIcon; tint: string }> = {
  snake: { icon: SnakeIcon, tint: "from-brand/25 via-amber-500/10 to-transparent" },
  bubble: { icon: BubbleIcon, tint: "from-water/30 via-fuchsia-500/10 to-transparent" },
  interior: { icon: SpongeIcon, tint: "from-aqua/25 via-brand/10 to-transparent" },
};

export function GameCard({ id, href, onClick }: { id: GameId; href?: string; onClick?: () => void }) {
  const { icon: Icon, tint } = THEME[id];
  const g = t.games[id];
  const inner = (
    <>
      <div className={`absolute inset-0 bg-gradient-to-r ${tint}`} />
      <Icon className="relative h-[72px] w-[72px] shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]" />
      <div className="relative min-w-0 flex-1 text-left">
        <div className="text-xl font-semibold leading-tight">{g.name}</div>
        <div className="text-[15px] leading-snug text-white/75">{g.short}</div>
        <div className="mt-1 inline-block rounded-full bg-black/40 px-2 py-0.5 text-xs font-medium text-brand">
          ⏱ {GAME_RULES[id].durationSeconds}
          {t.select.seconds}
        </div>
      </div>
      <svg viewBox="0 0 24 24" className="relative h-7 w-7 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </>
  );
  const cls =
    "relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border-2 border-brand/80 bg-coal p-3 pr-2 transition active:scale-[0.98] glow-yellow";
  return href ? (
    <Link href={href} className={cls} data-game={id}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} data-game={id}>
      {inner}
    </button>
  );
}
