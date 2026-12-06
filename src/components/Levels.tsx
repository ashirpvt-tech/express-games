"use client";
// Level system UI shared by every game: the "win a voucher" banner on the
// intro screen, the level badge + progress bar while playing and the
// "LEVEL UP" overlay.
import type { GameId } from "@/lib/games";
import { LEVEL_RULES, levelProgress, type Level } from "@/lib/levels";
import { fill, useI18n } from "@/i18n";

const LEVEL_COLORS: Record<Level, string> = {
  1: "from-aqua to-water",
  2: "from-brand to-orange-400",
  3: "from-pink-500 via-fuchsia-500 to-brand",
};

export function VoucherIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="vch-g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff07a" />
          <stop offset="0.5" stopColor="#ffd500" />
          <stop offset="1" stopColor="#f5a800" />
        </linearGradient>
      </defs>
      <path
        d="M6 2h52a4 4 0 0 1 4 4v8a6 6 0 0 0 0 12v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-8a6 6 0 0 0 0-12V6a4 4 0 0 1 4-4z"
        fill="url(#vch-g)"
        stroke="#7a5a00"
        strokeWidth="2"
      />
      <path d="M44 6v28" stroke="#7a5a00" strokeWidth="1.6" strokeDasharray="3 3" />
      <text x="23" y="27" textAnchor="middle" fontSize="17" fontWeight="800" fill="#0a0a0b" fontFamily="system-ui, sans-serif">
        5€
      </text>
      <circle cx="53" cy="20" r="4" fill="#0a0a0b" opacity="0.85" />
    </svg>
  );
}

/** Intro screen: "Reach Level 3 and win a €5 voucher!" + how to level up. */
export function LevelBanner({ gameId }: { gameId: GameId }) {
  const { t, num } = useI18n();
  const rule = LEVEL_RULES[gameId];
  return (
    <div data-testid="reward-banner" className="relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-brand bg-gradient-to-br from-brand/25 via-black/60 to-aqua/20 px-4 py-3 text-left shadow-[0_0_28px_rgba(255,213,0,0.3)] short:py-2.5 tiny:px-3 tiny:py-2">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.18)_45%,transparent_60%)] bg-[length:250%_100%] [animation:shimmer_2.8s_linear_infinite]" />
      <div className="relative flex items-center gap-3">
        <VoucherIcon className="animate-float h-12 w-[74px] shrink-0 short:h-10 short:w-[62px] drop-shadow-[0_4px_10px_rgba(255,213,0,0.45)]" />
        <p className="text-[19px] font-bold leading-tight text-white short:text-[17px] tiny:text-[15px]">{t.levels.banner}</p>
      </div>
      <div className="relative mt-2 flex items-center gap-1.5 short:mt-1.5" aria-hidden>
        {([1, 2, 3] as Level[]).map((l) => (
          <div key={l} className="flex flex-1 items-center gap-1.5">
            <span className={`grid h-7 min-w-7 place-items-center rounded-full bg-gradient-to-br px-1.5 text-sm font-extrabold text-ink ${LEVEL_COLORS[l]}`}>{l}</span>
            {l < 3 ? <span className="h-1 flex-1 rounded-full bg-white/25" /> : <span className="text-lg">🎁</span>}
          </div>
        ))}
      </div>
      <p className="relative mt-1.5 text-[13.5px] leading-snug text-white/80">
        {rule.measure === "score" ? fill(t.levels.rulesScore, { a: num(rule.level2), b: num(rule.level3) }) : t.levels.rulesSudoku}
      </p>
      <p className="relative text-[13.5px] leading-snug text-aqua">{t.levels.hint[gameId]}</p>
    </div>
  );
}

/** In-game: level badge and progress towards the next level. */
export function LevelHud({ gameId, level, score, progress, compact = false }: { gameId: GameId; level: Level; score: number; progress: number; compact?: boolean }) {
  const { t, num } = useI18n();
  const rule = LEVEL_RULES[gameId];
  const frac = levelProgress(gameId, score, progress);
  const pct = Math.round(frac * 100);
  const next = (level + 1) as Level;
  let label: string;
  if (level >= 3) label = t.levels.voucherReached;
  else if (rule.measure === "score") {
    const target = level === 1 ? rule.level2 : rule.level3;
    label = fill(t.levels.toNext, { n: num(Math.max(0, target - score)), l: next });
  } else {
    const target = level === 1 ? rule.level2 : rule.level3;
    label = fill(t.levels.toNextSudoku, { n: Math.max(1, Math.ceil((target - progress) * 100)), l: next });
  }
  return (
    <div className={`relative flex items-center gap-2 px-4 ${compact ? "pb-1" : "pb-2"}`} data-testid="level-hud" data-level={level}>
      <div
        key={level}
        className={`animate-pop-in flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-br px-2.5 ${compact ? "py-0 text-[13px]" : "py-0.5 text-[15px]"} font-extrabold text-ink shadow-[0_2px_0_rgba(0,0,0,0.5)] ${LEVEL_COLORS[level]}`}
        aria-label={fill(t.levels.level, { n: level })}
      >
        <span className="text-[11px] opacity-75">{t.levels.levelShort}</span>
        <span data-testid="level-number">{level}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className={`relative ${compact ? "h-4" : "h-5"} overflow-hidden rounded-full border border-white/15 bg-white/10`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
          <div
            className={`relative h-full overflow-hidden rounded-full bg-gradient-to-r transition-[width] duration-300 ${level >= 3 ? "from-pink-500 via-brand to-aqua" : "from-water via-aqua to-brand"}`}
            style={{ width: `${Math.max(pct, 4)}%` }}
          >
            <div className="absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.55)_45%,transparent_65%)] bg-[length:200%_100%] [animation:shimmer_1.8s_linear_infinite]" />
          </div>
          <span className={`absolute inset-0 flex items-center justify-center truncate px-2 ${compact ? "text-[11px]" : "text-[12.5px]"} font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]`}>
            {level >= 3 ? `🎁 ${label}` : label}
          </span>
        </div>
      </div>
      <VoucherIcon className={`h-6 w-9 shrink-0 transition ${level >= 3 ? "animate-bob opacity-100" : "opacity-40 grayscale"}`} />
    </div>
  );
}

const SPARKS = Array.from({ length: 14 }, (_, i) => ({ a: (360 / 14) * i, d: 80 + (i % 3) * 28, c: ["#ffd500", "#22d3ee", "#ffffff", "#f472b6"][i % 4] }));

/** Big "LEVEL 2!" overlay, shown for a moment when a new level is reached. */
export function LevelUpOverlay({ level }: { level: Level }) {
  const { t } = useI18n();
  return (
    <div aria-live="assertive" data-testid="level-up" className="pointer-events-none absolute inset-0 z-20 grid place-items-center px-6">
      <div className="relative text-center" style={{ animation: "levelup-in 1.9s cubic-bezier(0.2,0.9,0.3,1.2) both" }}>
        <div aria-hidden className="absolute left-1/2 top-1/2">
          {SPARKS.map((s, i) => (
            <span
              key={i}
              className="absolute block h-3 w-3 rounded-full"
              style={{ background: s.c, ["--a" as string]: `${s.a}deg`, ["--d" as string]: `${s.d}px`, animation: "burst-out 0.8s ease-out both" }}
            />
          ))}
        </div>
        <div className={`rounded-3xl border-[3px] border-white/80 bg-gradient-to-br px-7 py-3 shadow-[0_0_50px_rgba(255,213,0,0.55)] ${LEVEL_COLORS[level]}`}>
          <div className="text-5xl font-black italic tracking-tight text-ink drop-shadow-[0_2px_0_rgba(255,255,255,0.5)]">{fill(t.levels.levelUp, { n: level })}</div>
        </div>
        <div className="mx-auto mt-3 max-w-[260px] rounded-2xl bg-black/75 px-3 py-1.5 text-lg font-bold leading-snug text-white">
          {level >= 3 ? `🎁 ${t.levels.levelUp3}` : t.levels.levelUp2}
        </div>
      </div>
    </div>
  );
}
