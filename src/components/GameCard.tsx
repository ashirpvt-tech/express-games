"use client";
import Link from "next/link";
import type { GameId } from "@/lib/games";
import { GAME_RULES, NEW_GAMES } from "@/lib/games";
import { fill, useI18n, type Strings } from "@/i18n";
import { BubbleIcon, SnakeIcon, SpongeIcon } from "./Art";
import { MEMORY_TINT, MemoryIcon, MemoryItemArt, SudokuIcon } from "./MemoryArt";

// Each card gets its own little illustrated "scene" behind the game icon.
const THEME: Record<GameId, { icon: typeof SnakeIcon; scene: string; tint: string }> = {
  memory_match: {
    icon: MemoryIcon,
    scene: "bg-[radial-gradient(circle_at_50%_40%,#4a3a00,#141416_75%)]",
    tint: "from-brand/30 via-pink-500/10 to-transparent",
  },
  sudoku: {
    icon: SudokuIcon,
    scene: "bg-[radial-gradient(circle_at_50%_100%,#1e6fd9,#0b2245_60%,#0a0f1c)]",
    tint: "from-water/30 via-brand/10 to-transparent",
  },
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

export function durationLabel(t: Strings, id: GameId) {
  const s = GAME_RULES[id].durationSeconds;
  return s >= 120 ? fill(t.select.minutes, { n: s / 60 }) : fill(t.select.seconds, { n: s });
}

function NewBadge({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span
      data-testid="new-badge"
      className={`new-badge absolute z-10 rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-500 to-aqua px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_3px_10px_rgba(236,72,153,0.5)] ${className}`}
    >
      {t.select.newLabel}
    </span>
  );
}

function PlayButton({ big = false }: { big?: boolean }) {
  return (
    <div className={`btn-primary relative grid shrink-0 place-items-center rounded-full ${big ? "h-14 w-14" : "h-11 w-11"}`} aria-hidden>
      <svg viewBox="0 0 24 24" className={`ml-0.5 ${big ? "h-7 w-7" : "h-6 w-6"}`} fill="currentColor">
        <path d="M8 5v14l11-7z" />
      </svg>
    </div>
  );
}

function Clock() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2" />
    </svg>
  );
}

/** Big hero card used for the first game (Memory Match). */
function FeaturedInner({ id }: { id: GameId }) {
  const { t } = useI18n();
  const g = t.games[id];
  const fan = ["red", "yellow", "blue"] as const;
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(255,213,0,0.35),transparent_60%),radial-gradient(ellipse_at_0%_100%,rgba(34,211,238,0.25),transparent_60%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,rgba(255,213,0,0.05)_0_8px,transparent_8px_18px)]" />
      <NewBadge className="left-3 top-3" />
      <div className="relative flex h-[150px] items-center justify-center">
        {fan.map((item, k) => (
          <div
            key={item}
            className={`animate-float absolute h-[108px] w-[84px] overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-br ${MEMORY_TINT[item]} shadow-[0_8px_20px_rgba(0,0,0,0.55)]`}
            style={{ transform: `translateX(${(k - 1) * 70}px) rotate(${(k - 1) * 12}deg) translateY(${k === 1 ? -6 : 6}px)`, animationDelay: `${k * 0.4}s`, zIndex: k === 1 ? 2 : 1 }}
          >
            <MemoryItemArt item={item} className="absolute inset-1 h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)]" />
          </div>
        ))}
        <div className="absolute right-4 top-6 h-[64px] w-[50px] rotate-[18deg] rounded-xl border-2 border-brand bg-coal shadow-lg">
          <span className="absolute inset-1.5 rounded-lg bg-[repeating-linear-gradient(45deg,rgba(255,213,0,0.25)_0_4px,transparent_4px_9px)]" />
        </div>
      </div>
      <div className="relative flex items-end gap-3 px-1 pb-1">
        <div className="min-w-0 flex-1 text-left">
          {!g.name.startsWith("WaschEngel") && <div className="text-[13px] font-semibold uppercase tracking-[0.18em] text-brand/90">WaschEngel</div>}
          <div className="text-[28px] font-bold leading-tight">{g.name}</div>
          <div className="text-[15px] leading-snug text-white/80">{g.short}</div>
          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-xs font-medium text-brand">
            <Clock />
            {durationLabel(t, id)}
          </div>
        </div>
        <PlayButton big />
      </div>
    </>
  );
}

export function GameCard({ id, href, onClick, featured = false }: { id: GameId; href?: string; onClick?: () => void; featured?: boolean }) {
  const { icon: Icon, scene, tint } = THEME[id];
  const { t } = useI18n();
  const g = t.games[id];
  const isNew = NEW_GAMES.includes(id);
  const inner = featured ? (
    <FeaturedInner id={id} />
  ) : (
    <>
      <div className={`absolute inset-0 bg-gradient-to-r ${tint}`} />
      <div className={`relative grid h-[84px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 ${scene}`}>
        <span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-white/60" />
        <span className="absolute bottom-3 right-2 h-3 w-3 rounded-full border border-white/40 bg-white/10" />
        <Icon className="animate-float relative h-[70px] w-[70px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" />
      </div>
      {isNew && <NewBadge className="left-1.5 top-1.5" />}
      <div className="relative min-w-0 flex-1 text-left">
        <div className="text-xl font-semibold leading-tight">{g.name}</div>
        <div className="text-[15px] leading-snug text-white/75">{g.short}</div>
        <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-xs font-medium text-brand">
          <Clock />
          {durationLabel(t, id)}
        </div>
      </div>
      <PlayButton />
    </>
  );
  const cls = featured
    ? "group relative block w-full overflow-hidden rounded-3xl border-[3px] border-brand bg-coal p-3 transition hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_#ffd500,0_0_40px_rgba(255,213,0,0.4)] active:scale-[0.98] animate-glow"
    : "group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border-2 border-brand/80 bg-coal p-2.5 pr-3 transition hover:-translate-y-0.5 hover:border-brand active:scale-[0.98] glow-yellow";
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
