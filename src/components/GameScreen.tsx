"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { GAME_RULES, type GameId } from "@/lib/games";
import { api, ApiError, type PlayerBest } from "@/lib/client/api";
import { usePlayer } from "@/lib/client/player";
import { t } from "@/i18n";
import { ScreenHeader } from "./ScreenHeader";
import { RestartButton, ScorePill, TimerPill } from "./Hud";
import { playSound } from "@/lib/client/sound";
import { BubbleIcon, SnakeIcon, SpongeIcon } from "./Art";
import { Bubbles } from "./Bubbles";
import { ResultView } from "./ResultView";
import { SnakeGame } from "@/games/SnakeGame";
import { BubblePopGame } from "@/games/BubblePopGame";
import { InteriorCleanGame } from "@/games/InteriorCleanGame";

export interface GameProps {
  /** Seconds left on the clock (shared timer). */
  timeLeft: number;
  /** Report the live score. */
  onScore: (score: number) => void;
  /** End early (e.g. collision / everything cleaned) with a final score. */
  onEnd: (finalScore: number, reason: EndReason) => void;
}

export type EndReason = "time" | "crash" | "complete";

type Phase =
  | { kind: "intro" }
  | { kind: "starting" }
  | { kind: "countdown"; n: number }
  | { kind: "playing" }
  | { kind: "result"; score: number; reason: EndReason; durationSeconds: number };

export type SubmitState =
  | { kind: "saving" }
  | { kind: "saved"; best: PlayerBest | null; isNewBest: boolean; previousBest: number | null }
  | { kind: "error"; message: string; canRetry: boolean };

const ICONS = { snake: SnakeIcon, bubble: BubbleIcon, interior: SpongeIcon };

export function GameScreen({ gameId }: { gameId: GameId }) {
  const router = useRouter();
  const { player, ready, setPlayer } = usePlayer();
  const rules = GAME_RULES[gameId];
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(rules.durationSeconds);
  const [submit, setSubmit] = useState<SubmitState>({ kind: "saving" });
  const [startError, setStartError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const sessionRef = useRef<string | null>(null);
  /** Best score before this attempt (undefined = unknown, null = never played). */
  const prevBestRef = useRef<number | null | undefined>(undefined);
  const lastTickRef = useRef(0);
  const scoreRef = useRef(0);
  const startedAtRef = useRef(0);
  const endedRef = useRef(false);

  useEffect(() => {
    if (ready && !player) router.replace("/");
  }, [ready, player, router]);

  const submitScore = useCallback(
    async (finalScore: number, durationSeconds: number) => {
      if (!player || !sessionRef.current) return;
      setSubmit({ kind: "saving" });
      try {
        const res = await api.submitScore(player, sessionRef.current, finalScore, durationSeconds);
        const prev = prevBestRef.current;
        // A new personal best means beating the previous best, not tying it.
        const isNewBest = prev === undefined ? res.isNewBest : finalScore > 0 && (prev === null || finalScore > prev);
        setSubmit({ kind: "saved", best: res.best, isNewBest, previousBest: prev ?? null });
        if (isNewBest) setTimeout(() => playSound("highscore"), 250);
        if (res.best) prevBestRef.current = res.best.bestScore;
      } catch (e) {
        const code = e instanceof ApiError ? e.code : "generic";
        if (code === "invalid_player") setPlayer(null);
        setSubmit({
          kind: "error",
          message: t.errors[code] ?? t.errors.generic,
          canRetry: code === "network" || code === "db_error" || code === "server_error" || code === "generic",
        });
      }
    },
    [player, setPlayer],
  );

  const end = useCallback(
    (finalScore: number, reason: EndReason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const elapsed = (performance.now() - startedAtRef.current) / 1000;
      const durationSeconds = Math.min(rules.durationSeconds, Math.max(0, Math.floor(elapsed)));
      const clean = Math.max(0, Math.min(rules.maxScore, Math.round(finalScore / rules.scoreStep) * rules.scoreStep));
      scoreRef.current = clean;
      setScore(clean);
      setPhase({ kind: "result", score: clean, reason, durationSeconds });
      playSound(reason === "crash" ? "crash" : "complete");
      void submitScore(clean, durationSeconds);
    },
    [rules, submitScore],
  );

  const onScore = useCallback((s: number) => {
    scoreRef.current = s;
    setScore(s);
  }, []);

  // Remember the player's best before playing, to detect a real new high score.
  useEffect(() => {
    if (!player) return;
    let cancelled = false;
    api
      .leaderboard(gameId, "all", player.playerId)
      .then((r) => {
        if (!cancelled && prevBestRef.current === undefined) prevBestRef.current = r.me?.bestScore ?? null;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [gameId, player]);

  async function start() {
    if (!player) return;
    endedRef.current = true; // a restart abandons the running round
    setStartError(null);
    setPhase({ kind: "starting" });
    try {
      const s = await api.startSession(player, gameId);
      sessionRef.current = s.sessionId;
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "generic";
      if (code === "invalid_player") {
        setPlayer(null);
        return;
      }
      setStartError(t.errors[code] ?? t.errors.generic);
      setPhase({ kind: "intro" });
      return;
    }
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(rules.durationSeconds);
    endedRef.current = false;
    setPhase({ kind: "countdown", n: 3 });
  }

  // 3-2-1-GO countdown
  useEffect(() => {
    if (phase.kind !== "countdown") return;
    playSound(phase.n > 0 ? "tick" : "go");
    const id = setTimeout(
      () => {
        if (phase.n > 0) setPhase({ kind: "countdown", n: phase.n - 1 });
        else {
          startedAtRef.current = performance.now();
          lastTickRef.current = 0;
          setRound((r) => r + 1);
          setPhase({ kind: "playing" });
        }
      },
      phase.n > 0 ? 700 : 450,
    );
    return () => clearTimeout(id);
  }, [phase]);

  // Shared game clock
  useEffect(() => {
    if (phase.kind !== "playing") return;
    let raf = 0;
    const tick = () => {
      const left = rules.durationSeconds - (performance.now() - startedAtRef.current) / 1000;
      setTimeLeft(Math.max(0, left));
      const whole = Math.ceil(left);
      if (whole <= 5 && whole >= 1 && whole !== lastTickRef.current) {
        lastTickRef.current = whole;
        playSound("tick");
      }
      if (left <= 0) end(scoreRef.current, "time");
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase.kind, rules.durationSeconds, end]);

  // Lock page scrolling while on the game screen
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const Icon = ICONS[gameId];
  const g = t.games[gameId];
  const playing = phase.kind === "playing" || phase.kind === "countdown";

  return (
    <main className="no-scroll mx-auto flex max-w-md flex-col bg-ink">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(255,213,0,0.14),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[radial-gradient(ellipse_at_bottom,rgba(34,211,238,0.14),transparent_70%)]" />
      <ScreenHeader title={g.name} backHref="/games" backLabel={t.play.back} />

      {phase.kind === "result" ? (
        <ResultView
          gameId={gameId}
          score={phase.score}
          reason={phase.reason}
          submit={submit}
          onRetrySubmit={() => submitScore(phase.score, phase.durationSeconds)}
          onPlayAgain={start}
        />
      ) : phase.kind === "intro" || phase.kind === "starting" ? (
        <div className="relative flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] text-center">
          <Bubbles className="opacity-50" />
          <div className="relative grid h-48 w-48 place-items-center">
            <div className="absolute inset-0 animate-[spin_14s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,rgba(255,213,0,0.35),rgba(34,211,238,0.25),rgba(255,213,0,0.05),rgba(34,211,238,0.3),rgba(255,213,0,0.35))] blur-xl" />
            <div className="absolute inset-4 rounded-full border-2 border-brand/40 bg-coal/80" />
            <Icon className="animate-bob relative h-36 w-36 drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]" />
          </div>
          <p className="relative max-w-xs text-xl leading-snug text-white/90">{g.howTo}</p>
          <div className="relative flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-4 py-1.5 font-semibold text-brand">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2M9 2h6" />
            </svg>
            {rules.durationSeconds} {t.select.seconds}
          </div>
          {startError && (
            <p role="alert" className="relative text-red-300">
              {startError}
            </p>
          )}
          <button
            type="button"
            onClick={start}
            disabled={phase.kind === "starting" || !player}
            className="btn-primary btn-shine relative w-full max-w-xs rounded-full py-4 text-2xl font-bold"
          >
            {phase.kind === "starting" ? t.play.starting : t.play.start}
          </button>
          <Link href="/games" className="relative text-white/60 underline-offset-4 active:underline">
            {t.result.backToGames}
          </Link>
        </div>
      ) : (
        <>
          <div className="relative flex items-center justify-between gap-2 px-4 pb-2">
            <TimerPill seconds={timeLeft} total={rules.durationSeconds} label={t.play.time} />
            <ScorePill score={score} label={t.play.score} />
            <RestartButton onClick={start} label={t.play.restart} disabled={phase.kind !== "playing"} />
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {playing && phase.kind === "playing" && (
              <>
                {gameId === "snake" && <SnakeGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
                {gameId === "bubble" && <BubblePopGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
                {gameId === "interior" && <InteriorCleanGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
              </>
            )}
            {phase.kind === "countdown" && <Countdown n={phase.n} />}
          </div>
        </>
      )}
    </main>
  );
}

function Countdown({ n }: { n: number }) {
  return (
    <div className="absolute inset-0 grid place-items-center" data-testid="countdown">
      <div key={n} className="relative grid h-56 w-56 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="44" fill="rgba(255,213,0,0.06)" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke={n > 0 ? "#ffd500" : "#22d3ee"}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="276.5"
            style={{ animation: "countdown-ring 0.7s linear forwards" }}
          />
        </svg>
        <span className="absolute inset-0 rounded-full" style={{ animation: "countdown-burst 0.7s ease-out forwards" }} />
        <div className="animate-pop-in text-center">
          {n > 0 ? (
            <>
              <div className="text-xl text-white/70">{t.play.getReady}</div>
              <div className="text-[110px] font-bold leading-none text-brand drop-shadow-[0_0_30px_rgba(255,213,0,0.6)]">{n}</div>
            </>
          ) : (
            <div className="text-[84px] font-bold leading-none text-aqua drop-shadow-[0_0_30px_rgba(34,211,238,0.7)]">{t.play.go}</div>
          )}
        </div>
      </div>
    </div>
  );
}
