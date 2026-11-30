"use client";
// Shared timer, scoreboard, progress and restart controls used by all three games.
import { useEffect, useRef, useState } from "react";

export function TimerPill({ seconds, total, label }: { seconds: number; total?: number; label: string }) {
  const s = Math.max(0, Math.ceil(seconds));
  const urgent = s <= 5;
  const frac = total ? Math.max(0, Math.min(1, seconds / total)) : 1;
  const C = 2 * Math.PI * 9;
  return (
    <div
      role="timer"
      aria-label={`${label} ${s}`}
      className={`flex items-center gap-1.5 rounded-full border-2 bg-black/40 py-1 pl-1.5 pr-3 text-lg font-semibold tabular-nums backdrop-blur ${
        urgent ? "animate-pulse border-red-400 text-red-300" : "border-brand/70 text-white"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7 -rotate-90" aria-hidden>
        <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3.2" />
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke={urgent ? "#f87171" : "#ffd500"}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
        />
      </svg>
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </div>
  );
}

export function ScorePill({ score, label }: { score: number; label: string }) {
  // little "bump" whenever the score goes up
  const [bump, setBump] = useState(0);
  const prev = useRef(score);
  useEffect(() => {
    if (score > prev.current) setBump((b) => b + 1);
    prev.current = score;
  }, [score]);
  return (
    <div aria-live="polite" className="flex items-center gap-1.5 rounded-full border-2 border-brand/70 bg-black/40 px-3 py-1 text-lg font-semibold tabular-nums backdrop-blur">
      <span className="text-white/80">{label}</span>
      <span key={bump} data-testid="live-score" className="ml-0.5 inline-block min-w-[2ch] text-right text-brand" style={{ animation: bump ? "score-bump 0.3s ease-out" : undefined }}>
        {score}
      </span>
    </div>
  );
}

export function RestartButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-white/25 bg-black/40 text-white/80 transition active:scale-90 active:bg-white/10 disabled:opacity-40"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
        <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
      </svg>
    </button>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="w-full" aria-label={`${label} ${pct}%`} data-testid="progress">
      <div className="mb-1 flex items-end justify-between font-medium text-white/80">
        <span className="text-sm">{label}</span>
        <span className={`text-xl font-bold tabular-nums ${pct >= 100 ? "text-emerald-300" : "text-brand"}`}>{pct}%</span>
      </div>
      <div className="relative h-4 overflow-hidden rounded-full border border-white/10 bg-white/10">
        <div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-water via-aqua to-brand transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        >
          <div className="absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.55)_45%,transparent_65%)] bg-[length:200%_100%] [animation:shimmer_1.8s_linear_infinite]" />
          <div className="absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}
