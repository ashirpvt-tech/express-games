// Shared timer + scoreboard pills used by all three games.
export function TimerPill({ seconds, label }: { seconds: number; label: string }) {
  const s = Math.max(0, Math.ceil(seconds));
  const urgent = s <= 5;
  return (
    <div
      role="timer"
      aria-label={`${label} ${s}`}
      className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-lg font-semibold tabular-nums ${urgent ? "animate-pulse border-red-400 text-red-300" : "border-brand/70 text-white"}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-brand" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2h6" />
      </svg>
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </div>
  );
}

export function ScorePill({ score, label }: { score: number; label: string }) {
  return (
    <div aria-live="polite" className="rounded-full border-2 border-brand/70 px-3 py-1 text-lg font-semibold tabular-nums">
      {label}: <span className="text-brand">{score}</span>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="w-full" aria-label={`${label} ${pct}%`}>
      <div className="mb-1 flex justify-between text-sm font-medium text-white/80">
        <span>{label}</span>
        <span className="text-brand tabular-nums">{pct}%</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-aqua via-water to-brand transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
