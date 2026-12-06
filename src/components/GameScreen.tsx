"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { GAME_RULES, type GameId } from "@/lib/games";
import { api, ApiError, type PlayerBest, type RewardInfo } from "@/lib/client/api";
import { levelFor, type Level } from "@/lib/levels";
import { LevelBanner, LevelHud, LevelUpOverlay } from "./Levels";
import { WinnerView } from "./RewardView";
import { usePlayer } from "@/lib/client/player";
import { useI18n } from "@/i18n";
import { durationLabel } from "./GameCard";
import { ScreenHeader } from "./ScreenHeader";
import { RestartButton, ScorePill, TimerPill } from "./Hud";
import { playSound } from "@/lib/client/sound";
import { BubbleIcon, SnakeIcon } from "./Art";
import { MemoryIcon, SudokuIcon } from "./MemoryArt";
import { Bubbles } from "./Bubbles";
import { ResultView } from "./ResultView";
import { SnakeGame } from "@/games/SnakeGame";
import { BubblePopGame } from "@/games/BubblePopGame";
import { MemoryMatchGame } from "@/games/MemoryMatchGame";
import { SudokuGame } from "@/games/SudokuGame";
import { isVerifiedGame, scoreVerified, type BreakdownLine, type GameProof, type GameSetup } from "@/games/verified";
import { DIFFICULTIES, type Difficulty } from "@/games/sudokuEngine";

export interface GameProps {
  /** Seconds left on the clock (shared timer). */
  timeLeft: number;
  /** Report the live score. */
  onScore: (score: number) => void;
  /** End early (e.g. collision / everything cleaned) with a final score. */
  onEnd: (finalScore: number, reason: EndReason, opts?: EndOpts) => void;
  /** Current level (1-3): games get harder as it rises. */
  level: Level;
  /** Sudoku: share of the empty cells filled in correctly (drives the level). */
  onProgress?: (progress: number) => void;
  /** Memory Match / Sudoku: what the server issued for this round. */
  setup?: GameSetup;
  /** Memory Match / Sudoku: latest moves, sent to the server for scoring. */
  onProof?: (proof: GameProof) => void;
}

export type EndReason = "time" | "crash" | "complete";
export interface EndOpts {
  celebrateMs?: number;
  /** Snake: what the hose crashed into. */
  detail?: "self" | "cone";
}

type Phase =
  | { kind: "intro" }
  | { kind: "starting" }
  | { kind: "countdown"; n: number }
  | { kind: "playing" }
  | { kind: "result"; score: number; reason: EndReason; durationSeconds: number; breakdown?: BreakdownLine[]; detail?: EndOpts["detail"] };

export type SubmitState =
  | { kind: "saving" }
  | { kind: "saved"; best: PlayerBest | null; isNewBest: boolean; previousBest: number | null; reward: RewardInfo | null }
  | { kind: "error"; code: string; canRetry: boolean };

const ICONS = { memory_match: MemoryIcon, sudoku: SudokuIcon, snake: SnakeIcon, bubble: BubbleIcon };

function defaultProof(setup: GameSetup): GameProof {
  return setup.kind === "memory" ? { flips: [] } : { difficulty: setup.difficulty, grid: setup.puzzle, hints: 0, mistakes: 0 };
}

export function GameScreen({ gameId }: { gameId: GameId }) {
  const router = useRouter();
  const { t } = useI18n();
  const { player, ready, setPlayer } = usePlayer();
  const rules = GAME_RULES[gameId];
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(rules.durationSeconds);
  const [submit, setSubmit] = useState<SubmitState>({ kind: "saving" });
  const [startError, setStartError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [setup, setSetup] = useState<GameSetup | undefined>(undefined);
  const setupRef = useRef<GameSetup | undefined>(undefined);
  const proofRef = useRef<GameProof | null>(null);
  const celebrateRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const [levelUp, setLevelUp] = useState<{ level: Level; key: number } | null>(null);
  const shownLevelsRef = useRef<Set<Level>>(new Set([1]));
  const [showWinner, setShowWinner] = useState(false);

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
        const res = await api.submitScore(player, sessionRef.current, finalScore, durationSeconds, proofRef.current ?? undefined);
        if (res.saved.score !== finalScore) {
          // The server's verified score is the one that counts.
          finalScore = res.saved.score;
          setScore(finalScore);
          setPhase((ph) => (ph.kind === "result" ? { ...ph, score: res.saved.score, breakdown: undefined } : ph));
        }
        const prev = prevBestRef.current;
        // A new personal best means beating the previous best, not tying it.
        const isNewBest = prev === undefined ? res.isNewBest : finalScore > 0 && (prev === null || finalScore > prev);
        const reward = res.reward ?? null;
        setSubmit({ kind: "saved", best: res.best, isNewBest, previousBest: prev ?? null, reward });
        if (reward?.status === "won" && reward.code) setShowWinner(true);
        else if (isNewBest) setTimeout(() => playSound("highscore"), 250);
        if (res.best) prevBestRef.current = res.best.bestScore;
      } catch (e) {
        const code = e instanceof ApiError ? e.code : "generic";
        if (code === "invalid_player") setPlayer(null);
        setSubmit({
          kind: "error",
          code,
          canRetry: code === "network" || code === "db_error" || code === "server_error" || code === "generic",
        });
      }
    },
    [player, setPlayer],
  );

  const end = useCallback(
    (finalScore: number, reason: EndReason, opts?: EndOpts) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const elapsed = (performance.now() - startedAtRef.current) / 1000;
      const durationSeconds = Math.min(rules.durationSeconds, Math.max(0, Math.floor(elapsed)));
      let breakdown: BreakdownLine[] | undefined;
      const st = setupRef.current;
      if (isVerifiedGame(gameId) && st) {
        // Same calculation the server repeats with its own copy of the puzzle.
        if (!proofRef.current) proofRef.current = defaultProof(st);
        const v = scoreVerified(st, proofRef.current, durationSeconds);
        finalScore = v?.score ?? 0;
        breakdown = v?.breakdown;
      }
      const clean = Math.max(0, Math.min(rules.maxScore, Math.round(finalScore / rules.scoreStep) * rules.scoreStep));
      scoreRef.current = clean;
      setScore(clean);
      const show = () => {
        setLevelUp(null);
        setPhase({ kind: "result", score: clean, reason, durationSeconds, breakdown, detail: opts?.detail });
        playSound(reason === "crash" ? "crash" : gameId === "sudoku" && reason === "complete" ? "solved" : "complete");
      };
      if (opts?.celebrateMs) celebrateRef.current = setTimeout(show, opts.celebrateMs);
      else show();
      void submitScore(clean, durationSeconds);
    },
    [rules, submitScore, gameId],
  );

  const onProof = useCallback((p: GameProof) => {
    proofRef.current = p;
  }, []);

  const onScore = useCallback((s: number) => {
    scoreRef.current = s;
    setScore(s);
  }, []);

  const onProgress = useCallback((p: number) => {
    progressRef.current = p;
    setProgress(p);
  }, []);

  const level = levelFor(gameId, score, progress);

  // "LEVEL UP!" the first time each level is reached in a round
  useEffect(() => {
    if (phase.kind !== "playing" || endedRef.current || shownLevelsRef.current.has(level)) return;
    shownLevelsRef.current.add(level);
    setLevelUp({ level, key: Date.now() });
    playSound("levelup", level);
    if (navigator.vibrate) navigator.vibrate(level >= 3 ? [40, 40, 90] : 40);
  }, [level, phase.kind]);

  useEffect(() => {
    if (!levelUp) return;
    const id = setTimeout(() => setLevelUp(null), 1900);
    return () => clearTimeout(id);
  }, [levelUp]);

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
    if (celebrateRef.current) clearTimeout(celebrateRef.current);
    setStartError(null);
    setPhase({ kind: "starting" });
    try {
      const s = await api.startSession(player, gameId, gameId === "sudoku" ? difficulty : undefined);
      if (isVerifiedGame(gameId) && !s.setup) throw new ApiError("generic", 500);
      sessionRef.current = s.sessionId;
      setupRef.current = s.setup;
      proofRef.current = s.setup ? defaultProof(s.setup) : null;
      setSetup(s.setup);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "generic";
      if (code === "invalid_player") {
        setPlayer(null);
        return;
      }
      setStartError(code);
      setPhase({ kind: "intro" });
      return;
    }
    scoreRef.current = 0;
    setScore(0);
    progressRef.current = 0;
    setProgress(0);
    shownLevelsRef.current = new Set([1]);
    setLevelUp(null);
    setShowWinner(false);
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
      if (endedRef.current) return;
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

  const Icon = ICONS[gameId];
  const g = t.games[gameId];
  const playing = phase.kind === "playing" || phase.kind === "countdown";

  // Lock page scrolling only during the countdown and gameplay. The intro and
  // result screens must scroll, or the Start button can end up out of reach on
  // short phones (Safari with its toolbars showing).
  useEffect(() => {
    if (!playing) return;
    const html = document.documentElement;
    const prev = [document.body.style.overflow, html.style.overflow];
    document.body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev[0];
      html.style.overflow = prev[1];
    };
  }, [playing]);

  // Each new screen (intro, result, voucher) starts at the top.
  useEffect(() => {
    if (!playing) window.scrollTo(0, 0);
  }, [playing, phase.kind, showWinner]);

  return (
    <main className={`mx-auto flex max-w-md flex-col bg-ink ${playing ? "no-scroll" : "screen-scroll relative"}`}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(255,213,0,0.14),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[radial-gradient(ellipse_at_bottom,rgba(34,211,238,0.14),transparent_70%)]" />
      <ScreenHeader title={g.name} backHref="/games" backLabel={t.play.back} />

      {phase.kind === "result" && showWinner && submit.kind === "saved" && submit.reward?.code ? (
        <WinnerView
          code={submit.reward.code}
          playerName={player?.displayName ?? ""}
          gameName={g.name}
          expiresAt={submit.reward.expiresAt}
          onContinue={() => setShowWinner(false)}
        />
      ) : phase.kind === "result" ? (
        <ResultView
          gameId={gameId}
          score={phase.score}
          reason={phase.reason}
          breakdown={phase.breakdown}
          detail={phase.detail}
          level={levelFor(gameId, phase.score, gameId === "sudoku" ? (phase.reason === "complete" ? 1 : progressRef.current) : 0)}
          submit={submit}
          onShowVoucher={() => setShowWinner(true)}
          onRetrySubmit={() => submitScore(phase.score, phase.durationSeconds)}
          onPlayAgain={start}
        />
      ) : phase.kind === "intro" || phase.kind === "starting" ? (
        <div className="relative flex flex-1 flex-col items-center px-6 text-center">
          <Bubbles className="opacity-50" />
          <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-5 py-2 short:gap-3 tiny:gap-2.5">
            <div className="relative grid h-48 w-48 shrink-0 place-items-center short:h-32 short:w-32 tiny:h-24 tiny:w-24">
              <div className="absolute inset-0 animate-[spin_14s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,rgba(255,213,0,0.35),rgba(34,211,238,0.25),rgba(255,213,0,0.05),rgba(34,211,238,0.3),rgba(255,213,0,0.35))] blur-xl" />
              <div className="absolute inset-4 rounded-full border-2 border-brand/40 bg-coal/80 short:inset-2.5 tiny:inset-2" />
              <Icon className="animate-bob relative h-36 w-36 drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)] short:h-24 short:w-24 tiny:h-[72px] tiny:w-[72px]" />
            </div>
            <p className="relative max-w-xs text-xl leading-snug text-white/90 short:text-lg short:leading-tight tiny:text-base">{g.howTo}</p>
            <LevelBanner gameId={gameId} />
            <div className="relative flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-4 py-1.5 font-semibold text-brand short:py-1">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 2M9 2h6" />
              </svg>
              {durationLabel(t, gameId)}
            </div>
            {gameId === "sudoku" && (
              <div className="relative w-full max-w-xs" data-testid="difficulty-picker">
                <div className="mb-1.5 text-sm font-semibold uppercase tracking-[0.18em] text-white/60 short:mb-1">{t.sudoku.difficulty}</div>
                <div role="radiogroup" aria-label={t.sudoku.difficulty} className="grid grid-cols-3 gap-2 rounded-2xl border-2 border-line bg-coal p-1.5">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={difficulty === d}
                      data-difficulty={d}
                      onClick={() => setDifficulty(d)}
                      className={`rounded-xl py-2.5 text-lg font-bold transition active:scale-95 short:py-2 ${difficulty === d ? "bg-brand text-ink shadow-[0_3px_0_#a87d00]" : "text-white/80"}`}
                    >
                      {t.sudoku.levels[d]}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-sm text-white/60 short:mt-1">{t.sudoku.levelInfo[difficulty]}</div>
              </div>
            )}
            {startError && (
              <p role="alert" className="relative text-red-300">
                {t.errors[startError] ?? t.errors.generic}
              </p>
            )}
          </div>
          {/* Sticky footer: the Start button stays on screen however long the intro is. */}
          <div
            data-testid="start-bar"
            className="sticky bottom-0 z-10 -mx-6 flex w-[calc(100%+3rem)] flex-col items-center gap-2 bg-gradient-to-t from-ink from-70% to-transparent px-6 pt-5 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
          >
            <button
              type="button"
              onClick={start}
              disabled={phase.kind === "starting" || !player}
              className="btn-primary btn-shine relative w-full max-w-xs rounded-full py-4 text-2xl font-bold short:py-3"
            >
              {phase.kind === "starting" ? t.play.starting : t.play.start}
            </button>
            <Link href="/games" className="relative py-1 text-white/60 underline-offset-4 active:underline">
              {t.result.backToGames}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="relative flex items-center justify-between gap-2 px-4 pb-2">
            <TimerPill seconds={timeLeft} total={rules.durationSeconds} label={t.play.time} />
            {gameId === "sudoku" ? (
              <div className="rounded-full border-2 border-brand/70 bg-black/40 px-3 py-1 text-lg font-semibold text-brand" data-testid="difficulty-pill">
                {t.sudoku.levels[difficulty]}
              </div>
            ) : (
              <ScorePill score={score} label={t.play.score} />
            )}
            <RestartButton onClick={start} label={gameId === "sudoku" ? t.sudoku.newPuzzle : t.play.restart} disabled={phase.kind !== "playing"} />
          </div>
          <LevelHud gameId={gameId} level={level} score={score} progress={progress} compact={gameId === "sudoku"} />
          <div className="relative flex min-h-0 flex-1 flex-col">
            {playing && phase.kind === "playing" && (
              <>
                {gameId === "snake" && <SnakeGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} level={level} />}
                {gameId === "bubble" && <BubblePopGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} level={level} />}
                {gameId === "memory_match" && setup && (
                  <MemoryMatchGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} setup={setup} onProof={onProof} level={level} />
                )}
                {gameId === "sudoku" && setup && (
                  <SudokuGame key={round} timeLeft={timeLeft} onScore={onScore} onEnd={end} setup={setup} onProof={onProof} level={level} onProgress={onProgress} />
                )}
              </>
            )}
            {phase.kind === "countdown" && <Countdown n={phase.n} />}
            {phase.kind === "playing" && levelUp && <LevelUpOverlay key={levelUp.key} level={levelUp.level} />}
          </div>
        </>
      )}
    </main>
  );
}

function Countdown({ n }: { n: number }) {
  const { t } = useI18n();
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
