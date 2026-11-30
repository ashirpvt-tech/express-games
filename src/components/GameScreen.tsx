"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { GAME_RULES, type GameId } from "@/lib/games";
import { api, ApiError, type PlayerBest } from "@/lib/client/api";
import { usePlayer } from "@/lib/client/player";
import { t } from "@/i18n";
import { ScreenHeader } from "./ScreenHeader";
import { ScorePill, TimerPill } from "./Hud";
import { BubbleIcon, SnakeIcon, SpongeIcon } from "./Art";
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
  | { kind: "saved"; best: PlayerBest | null; isNewBest: boolean }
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
        setSubmit({ kind: "saved", best: res.best, isNewBest: res.isNewBest });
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
      void submitScore(clean, durationSeconds);
    },
    [rules, submitScore],
  );

  const onScore = useCallback((s: number) => {
    scoreRef.current = s;
    setScore(s);
  }, []);

  async function start() {
    if (!player) return;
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

  // 3-2-1 countdown
  useEffect(() => {
    if (phase.kind !== "countdown") return;
    const id = setTimeout(() => {
      if (phase.n > 1) setPhase({ kind: "countdown", n: phase.n - 1 });
      else {
        startedAtRef.current = performance.now();
        setRound((r) => r + 1);
        setPhase({ kind: "playing" });
      }
    }, 700);
    return () => clearTimeout(id);
  }, [phase]);

  // Shared game clock
  useEffect(() => {
    if (phase.kind !== "playing") return;
    let raf = 0;
    const tick = () => {
      const left = rules.durationSeconds - (performance.now() - startedAtRef.current) / 1000;
      setTimeLeft(Math.max(0, left));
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
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] text-center">
          <Icon className="animate-bob h-36 w-36" />
          <p className="max-w-xs text-xl leading-snug text-white/90">{g.howTo}</p>
          <div className="rounded-full bg-white/5 px-4 py-1.5 text-white/70">
            ⏱ {rules.durationSeconds} {t.select.seconds}
          </div>
          {startError && (
            <p role="alert" className="text-red-300">
              {startError}
            </p>
          )}
          <button
            type="button"
            onClick={start}
            disabled={phase.kind === "starting" || !player}
            className="btn-primary w-full max-w-xs rounded-full py-4 text-2xl font-bold"
          >
            {phase.kind === "starting" ? t.play.starting : t.play.start}
          </button>
          <Link href="/games" className="text-white/60 underline-offset-4 active:underline">
            {t.result.backToGames}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pb-2">
            <TimerPill seconds={timeLeft} label={t.play.time} />
            <ScorePill score={score} label={t.play.score} />
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {playing && phase.kind === "playing" && (
              <>
                {gameId === "snake" && <SnakeGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
                {gameId === "bubble" && <BubblePopGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
                {gameId === "interior" && <InteriorCleanGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} />}
              </>
            )}
            {phase.kind === "countdown" && (
              <div className="absolute inset-0 grid place-items-center">
                <div key={phase.n} className="animate-pop-in text-center">
                  <div className="text-2xl text-white/70">{t.play.getReady}</div>
                  <div className="text-[120px] font-bold leading-none text-brand drop-shadow-[0_0_30px_rgba(255,213,0,0.5)]">{phase.n}</div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
