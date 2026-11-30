"use client";
import Link from "next/link";
import type { GameId } from "@/lib/games";
import { GAME_RULES } from "@/lib/games";
import { t } from "@/i18n";
import { BubbleIcon, SnakeIcon, SpongeIcon } from "./Art";

// Each card gets its own little illustrated "scene" behind the game icon.
const THEME: Record<GameId, { icon: typeof SnakeIcon; scene: string; tint: string }> = {
  snake: {
    icon: SnakeIcon,
    scene:
      "bg-[linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px),radial-gradient(circle_at_50%_60%,#3a2c00,#141416_75%)] bg-[length:14px_14px,14px_14px,100%_100%]",
    tint: "from-brand/25 via-amber-500/10 to-transparent",
  },
  bubble: {
    icon: BubbleIcon,
    scene: "bg-[radial-gradient(circle_at_50%_110%,#1e6fd9,#0b2a55_55%,#0a0f1c)]",
    tint: "from-water/30 via-fuchsia-500/10 to-transparent",
  },
  interior: {
    icon: SpongeIcon,
    scene: "bg-[radial-gradient(circle_at_50%_100%,#0e7490,#0b3442_55%,#0b1416)]",
    tint: "from-aqua/25 via-brand/10 to-transparent",
  },
};

export function GameCard({ id, href, onClick }: { id: GameId; href?: string; onClick?: () => void }) {
  const { icon: Icon, scene, tint } = THEME[id];
  const g = t.games[id];
  const inner = (
    <>
      <div className={`absolute inset-0 bg-gradient-to-r ${tint}`} />
      <div className={`relative grid h-[84px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 ${scene}`}>
        <span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-white/60" />
        <span className="absolute bottom-3 right-2 h-3 w-3 rounded-full border border-white/40 bg-white/10" />
        <Icon className="animate-float relative h-[70px] w-[70px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" />
      </div>
      <div className="relative min-w-0 flex-1 text-left">
        <div className="text-xl font-semibold leading-tight">{g.name}</div>
        <div className="text-[15px] leading-snug text-white/75">{g.short}</div>
        <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-xs font-medium text-brand">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2" />
          </svg>
          {GAME_RULES[id].durationSeconds}
          {t.select.seconds}
        </div>
      </div>
      <div className="btn-primary relative grid h-11 w-11 shrink-0 place-items-center rounded-full" aria-hidden>
        <svg viewBox="0 0 24 24" className="ml-0.5 h-6 w-6" fill="currentColor">
          <path d="M8 5v14l11-7z" />
        </svg>
      </div>
    </>
  );
  const cls =
    "group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border-2 border-brand/80 bg-coal p-2.5 pr-3 transition active:scale-[0.98] glow-yellow";
  return href ? (
    <Link href={href} className={cls} data-game={id} aria-label={`${t.select.play}: ${g.name}`}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} data-game={id} aria-label={`${t.select.play}: ${g.name}`}>
      {inner}
    </button>
  );
}
