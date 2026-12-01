"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "@/components/GameScreen";
import { SUDOKU_MAX_HINTS, boxOf, colOf, gridFromString, gridToString, rowOf, sees, solve, type Difficulty } from "./sudokuEngine";
import { playSound } from "@/lib/client/sound";
import { fill, useI18n } from "@/i18n";

// WaschEngel Sudoku. The puzzle comes from the server (per session); the
// finished grid, hints and mistakes are sent back and checked there.
//
// Mistakes are only counted while "Show errors" is on (each wrong entry once,
// when it becomes visible), so turning error checking off is a real choice.

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuGame({ setup, onEnd, onProof, onProgress }: GameProps) {
  const { t } = useI18n();
  const difficulty: Difficulty = setup?.kind === "sudoku" ? setup.difficulty : "easy";
  const puzzle = useMemo(() => (setup?.kind === "sudoku" ? gridFromString(setup.puzzle) : null) ?? new Array(81).fill(0), [setup]);
  const solution = useMemo(() => solve(puzzle) ?? puzzle, [puzzle]);

  const [values, setValues] = useState<number[]>(() => puzzle.slice());
  const [notes, setNotes] = useState<number[]>(() => new Array(81).fill(0));
  const [hintCells, setHintCells] = useState<boolean[]>(() => new Array(81).fill(false));
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [checkErrors, setCheckErrors] = useState(true);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [shake, setShake] = useState<{ cell: number; n: number } | null>(null);
  const [solved, setSolved] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const hintsRef = useRef(0); // kept in sync with state, read in the same tap
  const mistakesRef = useRef(0);
  const countedRef = useRef<Set<string>>(new Set()); // "cell:value" already counted as a mistake
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize(Math.floor(Math.min(r.width, r.height, 540) / 9) * 9);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => {
    if (msgTimer.current) clearTimeout(msgTimer.current);
  }, []);

  // Level progress: share of the empty cells filled in correctly.
  useEffect(() => {
    let blanks = 0;
    let right = 0;
    for (let i = 0; i < 81; i++) {
      if (puzzle[i] !== 0) continue;
      blanks++;
      if (values[i] === solution[i]) right++;
    }
    onProgress?.(blanks ? right / blanks : 0);
  }, [values, puzzle, solution, onProgress]);

  // Keep the proof for the server up to date.
  useEffect(() => {
    onProof?.({ difficulty, grid: gridToString(values), hints: hintsRef.current, mistakes: mistakesRef.current });
  }, [values, hints, mistakes, difficulty, onProof]);

  const flash = useCallback((text: string) => {
    setMessage(text);
    if (msgTimer.current) clearTimeout(msgTimer.current);
    msgTimer.current = setTimeout(() => setMessage(null), 1800);
  }, []);

  const locked = (i: number) => puzzle[i] !== 0 || hintCells[i];
  const isWrong = (i: number, v = values[i]) => v !== 0 && v !== solution[i];

  function finishIfSolved(next: number[]) {
    if (next.some((v) => v === 0)) return;
    if (next.every((v, i) => v === solution[i])) {
      // hand over the final grid before ending (effects run too late for that)
      onProof?.({ difficulty, grid: gridToString(next), hints: hintsRef.current, mistakes: mistakesRef.current });
      setSolved(true);
      setSelected(null);
      onEnd(0, "complete", { celebrateMs: 1700 });
    } else {
      flash(t.sudoku.notRight);
    }
  }

  /** Count newly visible wrong entries (only while error checking is on). */
  function countMistakes(cells: number[], vals: number[], checking: boolean) {
    if (!checking) return 0;
    let added = 0;
    for (const i of cells) {
      if (!isWrong(i, vals[i])) continue;
      const key = `${i}:${vals[i]}`;
      if (countedRef.current.has(key)) continue;
      countedRef.current.add(key);
      added++;
    }
    if (added) {
      mistakesRef.current += added;
      setMistakes(mistakesRef.current);
    }
    return added;
  }

  function select(i: number) {
    if (solved) return;
    setSelected(i);
    setConfirmClear(false);
    playSound("select");
  }

  function enter(n: number) {
    if (solved) return;
    const i = selected;
    if (i === null || locked(i)) {
      flash(t.sudoku.selectCell);
      return;
    }
    if (notesMode) {
      if (values[i] !== 0) return;
      setNotes((ns) => {
        const next = ns.slice();
        next[i] ^= 1 << n;
        return next;
      });
      playSound("select");
      return;
    }
    if (values[i] === n) return;
    const next = values.slice();
    next[i] = n;
    setValues(next);
    setNotes((ns) => {
      const out = ns.slice();
      out[i] = 0;
      // a correct number clears that pencil mark from its row, column and box
      if (n === solution[i]) for (let k = 0; k < 81; k++) if (sees(i, k)) out[k] &= ~(1 << n);
      return out;
    });
    if (checkErrors && n !== solution[i]) {
      countMistakes([i], next, true);
      setShake({ cell: i, n: Date.now() });
      setTimeout(() => setShake(null), 300);
      playSound("wrong");
    } else {
      playSound("place", n);
    }
    finishIfSolved(next);
  }

  function erase() {
    const i = selected;
    if (solved || i === null || locked(i)) return;
    if (values[i] === 0 && notes[i] === 0) return;
    setValues((vs) => {
      const next = vs.slice();
      next[i] = 0;
      return next;
    });
    setNotes((ns) => {
      const next = ns.slice();
      next[i] = 0;
      return next;
    });
    playSound("wipe");
  }

  function hint() {
    if (solved) return;
    if (hintsRef.current >= SUDOKU_MAX_HINTS) {
      flash(t.sudoku.noHintsLeft);
      return;
    }
    let target = selected !== null && !locked(selected) && values[selected] !== solution[selected] ? selected : -1;
    if (target < 0) {
      const open = values.map((v, i) => (!locked(i) && v !== solution[i] ? i : -1)).filter((i) => i >= 0);
      if (!open.length) return;
      target = open[Math.floor(Math.random() * open.length)];
    }
    const next = values.slice();
    next[target] = solution[target];
    setValues(next);
    setHintCells((h) => {
      const out = h.slice();
      out[target] = true;
      return out;
    });
    setNotes((ns) => {
      const out = ns.slice();
      out[target] = 0;
      for (let k = 0; k < 81; k++) if (sees(target, k)) out[k] &= ~(1 << solution[target]);
      return out;
    });
    hintsRef.current += 1;
    setHints(hintsRef.current);
    setSelected(target);
    playSound("sparkle");
    finishIfSolved(next);
  }

  function clearAll() {
    if (solved) return;
    if (!confirmClear) {
      setConfirmClear(true);
      flash(t.sudoku.clearConfirm);
      return;
    }
    setConfirmClear(false);
    setValues(values.map((v, i) => (locked(i) ? v : 0)));
    setNotes(new Array(81).fill(0));
    playSound("wipe");
  }

  function toggleErrors() {
    const on = !checkErrors;
    setCheckErrors(on);
    // wrong numbers that become visible now count as mistakes
    if (on) {
      const wrong = values.map((_, i) => i).filter((i) => !locked(i) && isWrong(i));
      if (countMistakes(wrong, values, true)) playSound("wrong");
    }
  }

  // Desktop keyboard support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= "1" && e.key <= "9") enter(Number(e.key));
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") erase();
      else if (e.key === "n" || e.key === "N") setNotesMode((m) => !m);
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const cur = selected ?? 40;
        const r = rowOf(cur), c = colOf(cur);
        const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
        if (d) select(((r + d[0] + 9) % 9) * 9 + ((c + d[1] + 9) % 9));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const selVal = selected !== null ? values[selected] : 0;
  const counts = DIGITS.map((d) => values.filter((v, i) => v === d && (!checkErrors || v === solution[i])).length);
  const cell = size / 9;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col px-2 pb-[max(env(safe-area-inset-bottom),0.6rem)]" data-nosound>
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1 text-[15px] font-semibold [@media(max-height:700px)]:mb-1 [@media(max-height:700px)]:text-[13px]">
        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">
          {t.sudoku.mistakes} <span className={`tabular-nums ${mistakes ? "text-red-300" : "text-white"}`} data-testid="sudoku-mistakes">{mistakes}</span>
        </span>
        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">
          {t.sudoku.hints} <span className="tabular-nums text-brand" data-testid="sudoku-hints">{SUDOKU_MAX_HINTS - hints}</span>
        </span>
        <button
          type="button"
          onClick={toggleErrors}
          aria-pressed={checkErrors}
          data-testid="sudoku-errors"
          className={`rounded-full border px-2.5 py-1 transition active:scale-95 ${checkErrors ? "border-aqua/70 bg-aqua/15 text-aqua" : "border-white/20 text-white/60"}`}
        >
          {t.sudoku.checkErrors}: {checkErrors ? t.sudoku.on : t.sudoku.off}
        </button>
      </div>

      <div ref={boxRef} className="relative grid min-h-0 flex-1 place-items-center">
        <div
          role="grid"
          aria-label={t.sudoku.board}
          data-testid="sudoku-board"
          className="relative grid grid-cols-9 overflow-hidden rounded-xl border-[3px] border-ink bg-white shadow-[0_0_0_3px_#ffd500,0_10px_30px_rgba(0,0,0,0.5)]"
          style={{ width: size + 6, height: size + 6, visibility: size ? "visible" : "hidden" }}
        >
          {values.map((v, i) => {
            const r = rowOf(i), c = colOf(i);
            const given = puzzle[i] !== 0;
            const isSel = selected === i;
            const related = selected !== null && !isSel && (rowOf(selected) === r || colOf(selected) === c || boxOf(selected) === boxOf(i));
            const same = selVal !== 0 && v === selVal && !isSel;
            const wrong = checkErrors && !given && isWrong(i);
            let bg = (Math.floor(r / 3) + Math.floor(c / 3)) % 2 ? "#f3f7fb" : "#ffffff";
            if (related) bg = "#e2f3fd";
            if (same) bg = "#ffe98a";
            if (wrong) bg = "#ffe1e1";
            if (isSel) bg = "#ffd500";
            const color = given ? "#0a0a0b" : wrong ? "#dc2626" : hintCells[i] ? "#059669" : "#1e6fd9";
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                data-cell={i}
                data-given={given ? "1" : "0"}
                aria-selected={isSel}
                aria-label={`${fill(t.sudoku.cell, { r: r + 1, c: c + 1 })}: ${v || t.sudoku.empty}`}
                onClick={() => select(i)}
                className={`relative grid place-items-center leading-none transition-colors duration-150 ${solved ? "sudoku-wave" : ""} ${
                  shake?.cell === i ? "sudoku-shake" : ""
                }`}
                style={{
                  width: cell,
                  height: cell,
                  background: bg,
                  color,
                  fontSize: cell * 0.6,
                  fontWeight: given ? 700 : 600,
                  borderRight: c === 8 ? "none" : c % 3 === 2 ? "2.5px solid #0a0a0b" : "1px solid #c8d1dc",
                  borderBottom: r === 8 ? "none" : r % 3 === 2 ? "2.5px solid #0a0a0b" : "1px solid #c8d1dc",
                  animationDelay: solved ? `${(r + c) * 45}ms` : undefined,
                }}
              >
                {v !== 0 ? (
                  v
                ) : notes[i] ? (
                  <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-[6%]" aria-hidden>
                    {DIGITS.map((d) => (
                      <span key={d} className="grid place-items-center font-semibold text-slate-500" style={{ fontSize: cell * 0.24 }}>
                        {notes[i] & (1 << d) ? d : ""}
                      </span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {message && (
          <div role="status" className="animate-pop-in pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-brand/60 bg-ink/90 px-4 py-1.5 text-[15px] font-semibold text-brand">
            {message}
          </div>
        )}
        {solved && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="animate-pop-in rounded-full border-2 border-brand bg-ink/90 px-6 py-3 text-3xl font-bold text-brand shadow-[0_0_40px_rgba(255,213,0,0.5)]">
              {t.sudoku.solved}
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 grid grid-cols-4 gap-2 [@media(max-height:700px)]:mt-1.5">
        <ToolButton label={confirmClear ? `${t.sudoku.clear}?` : t.sudoku.clear} onClick={clearAll} active={confirmClear} testId="sudoku-clear">
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
        </ToolButton>
        <ToolButton label={t.sudoku.erase} onClick={erase} testId="sudoku-erase">
          <path d="M20 20H9L4 15l9-9 7 7-6 7M8.5 10.5l6 6" />
        </ToolButton>
        <ToolButton label={t.sudoku.notes} onClick={() => setNotesMode((m) => !m)} active={notesMode} testId="sudoku-notes">
          <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />
        </ToolButton>
        <ToolButton label={t.sudoku.hint} badge={SUDOKU_MAX_HINTS - hints} onClick={hint} disabled={hints >= SUDOKU_MAX_HINTS} testId="sudoku-hint">
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" />
        </ToolButton>
      </div>

      <div className="mt-2 grid grid-cols-9 gap-1 [@media(max-height:700px)]:mt-1.5" data-testid="sudoku-keypad">
        {DIGITS.map((d, k) => {
          const doneDigit = counts[k] >= 9;
          return (
            <button
              key={d}
              type="button"
              data-digit={d}
              onClick={() => enter(d)}
              aria-label={String(d)}
              className={`relative flex h-14 flex-col items-center [@media(max-height:700px)]:h-12 justify-center rounded-xl border-2 text-[26px] font-bold leading-none transition active:scale-90 ${
                notesMode ? "border-aqua/60 bg-aqua/10 text-aqua" : "border-brand/70 bg-coal text-white active:bg-brand active:text-ink"
              } ${doneDigit ? "opacity-35" : ""}`}
            >
              {d}
              <span className="mt-0.5 text-[10px] font-semibold text-white/45">{Math.max(0, 9 - counts[k])}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  active,
  disabled,
  testId,
  badge,
  children,
}: {
  label: string;
  badge?: number;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      data-testid={testId}
      className={`flex h-12 items-center justify-center gap-1.5 [@media(max-height:700px)]:h-10 rounded-xl border-2 text-[14px] font-semibold transition active:scale-95 disabled:opacity-40 ${
        active ? "border-aqua bg-aqua/20 text-aqua" : "border-white/20 bg-white/5 text-white/90"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
      <span className="truncate">{label}</span>
      {badge !== undefined && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-ink">{badge}</span>
      )}
    </button>
  );
}
