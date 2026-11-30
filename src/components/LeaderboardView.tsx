"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { GAME_IDS, isGameId, type GameId } from "@/lib/games";
import { api, ApiError, type LeaderboardEntry, type PlayerBest } from "@/lib/client/api";
import { usePlayer } from "@/lib/client/player";
import { useI18n } from "@/i18n";
import { ScreenHeader } from "./ScreenHeader";
import { Foam } from "./Bubbles";

type Period = "week" | "all";
type State = { kind: "loading" } | { kind: "error"; code: string } | { kind: "ok"; entries: LeaderboardEntry[]; me: PlayerBest | null };

const MEDAL = ["from-yellow-300 to-amber-500", "from-zinc-200 to-zinc-400", "from-orange-300 to-orange-600"];

function formatDate(iso: string, locale: string) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(locale, { day: "2-digit", month: "short" });
}

export function LeaderboardView() {
  const params = useSearchParams();
  const router = useRouter();
  const { t, locale, num } = useI18n();
  const { player, ready } = usePlayer();
  const initial = params.get("game");
  const [game, setGame] = useState<GameId>(isGameId(initial) ? initial : GAME_IDS[0]);
  const [period, setPeriod] = useState<Period>(params.get("period") === "all" ? "all" : "week");
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setState({ kind: "loading" });
      try {
        const res = await api.leaderboard(game, period, player?.playerId);
        setState({ kind: "ok", entries: res.entries, me: res.me });
      } catch (e) {
        const code = e instanceof ApiError ? e.code : "generic";
        if (!quiet) setState({ kind: "error", code });
      }
    },
    [game, period, player?.playerId],
  );

  useEffect(() => {
    if (!ready) return;
    void load();
    router.replace(`/leaderboard?game=${game}&period=${period}`, { scroll: false });
    // keep it fresh while open
    const id = setInterval(() => document.visibilityState === "visible" && load(true), 15000);
    const onVis = () => document.visibilityState === "visible" && load(true);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ready, load, game, period, router]);

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col">
      <ScreenHeader
        title={t.leaderboard.title}
        backHref={player ? "/games" : "/"}
        backLabel={t.play.back}
        right={
          <button type="button" onClick={() => load()} aria-label={t.leaderboard.retry} className="grid h-11 w-11 place-items-center rounded-full text-brand active:bg-white/10">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
            </svg>
          </button>
        }
      />

      <div role="tablist" className="mx-4 grid grid-cols-6 gap-2">
        {GAME_IDS.map((id, k) => (
          <button
            key={id}
            role="tab"
            aria-selected={game === id}
            data-tab={id}
            onClick={() => setGame(id)}
            className={`${k < 2 ? "col-span-3" : "col-span-2"} rounded-full border-2 px-2 py-2 text-[15px] font-semibold leading-tight transition ${game === id ? "border-brand bg-brand text-ink" : "border-line bg-coal text-white/85"}`}
          >
            {t.games[id].name}
          </button>
        ))}
      </div>

      <div className="mx-4 mt-3 grid grid-cols-2 rounded-full border-2 border-line bg-coal p-1">
        {(["week", "all"] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            aria-pressed={period === p}
            className={`rounded-full py-2 text-base font-semibold transition ${period === p ? "bg-brand text-ink" : "text-white/75"}`}
          >
            {p === "week" ? t.leaderboard.thisWeek : t.leaderboard.allTime}
          </button>
        ))}
      </div>

      <section className="mx-4 mt-4 min-h-[300px]" aria-live="polite">
        {state.kind === "loading" && (
          <ul className="space-y-2">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="h-14 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </ul>
        )}
        {state.kind === "error" && (
          <div role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/10 p-5 text-center">
            <p className="text-red-200">{t.errors[state.code] ?? t.leaderboard.error}</p>
            <button onClick={() => load()} className="mt-2 font-semibold text-brand underline underline-offset-4">
              {t.leaderboard.retry}
            </button>
          </div>
        )}
        {state.kind === "ok" && state.entries.length === 0 && (
          <p className="rounded-2xl border border-line bg-coal p-8 text-center text-lg text-white/70">{t.leaderboard.empty}</p>
        )}
        {state.kind === "ok" && state.entries.length > 0 && (
          <ol className="space-y-2" data-testid="leaderboard-list">
            {state.entries.map((e) => (
              <li
                key={e.rank}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${e.isMe ? "border-brand bg-brand/10" : "border-line bg-coal"}`}
              >
                {e.rank <= 3 ? (
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-b ${MEDAL[e.rank - 1]} text-lg font-bold text-ink shadow`}>{e.rank}</span>
                ) : (
                  <span className="grid h-9 w-9 shrink-0 place-items-center text-lg font-semibold text-white/70">{e.rank}</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-semibold">
                    {e.displayName}
                    {e.isMe && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs text-ink">{t.leaderboard.you}</span>}
                  </div>
                  <div className="text-xs text-white/50">{formatDate(e.achievedAt, locale)}</div>
                </div>
                <span className="text-xl font-bold tabular-nums text-brand">{num(e.bestScore)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {player && (
        <div className="mx-4 mt-4 flex items-center gap-3 rounded-full border-2 border-brand px-5 py-3 glow-yellow" data-testid="my-best">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-brand" fill="currentColor" aria-hidden>
            <path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z" />
          </svg>
          <div className="flex-1">
            <div className="text-base font-semibold">{t.leaderboard.yourBest}</div>
            {state.kind === "ok" && !state.me && <div className="text-xs text-white/60">{t.leaderboard.noScoreYet}</div>}
            {state.kind === "ok" && state.me && (
              <div className="text-xs text-white/60">
                #{state.me.rank} · {formatDate(state.me.achievedAt, locale)}
              </div>
            )}
          </div>
          <span className="text-2xl font-bold tabular-nums text-brand">{state.kind === "ok" && state.me ? num(state.me.bestScore) : "–"}</span>
        </div>
      )}

      <div className="flex-1" />
      <Foam className="mt-6 h-12 w-full" />
    </main>
  );
}
