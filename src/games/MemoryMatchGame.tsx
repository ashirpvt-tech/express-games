"use client";
import { useEffect, useRef, useState } from "react";
import type { GameProps } from "@/components/GameScreen";
import { MEMORY_ITEMS, MEMORY_MAX_FLIPS, MEMORY_SCORING } from "./memoryEngine";
import { MEMORY_TINT, MemoryItemArt } from "@/components/MemoryArt";
import { playSound } from "@/lib/client/sound";
import { useI18n } from "@/i18n";

// WaschEngel Memory Match: 4 x 4 cards, 8 pairs. The layout comes from the
// server (per session); every accepted tap is logged and sent back as proof.

/** How long a wrong pair stays visible, per level (shorter = harder). */
const MISMATCH_MS = { 1: 850, 2: 650, 3: 480 } as const;
const CONFETTI_COLORS = ["#ffd500", "#22d3ee", "#ffffff", "#f472b6", "#2f9bff", "#a3e635"];

export function MemoryMatchGame({ setup, onScore, onEnd, onProof, timeLeft, level }: GameProps) {
  const { t } = useI18n();
  const layout = setup?.kind === "memory" ? setup.layout : [];
  const [open, setOpen] = useState<number[]>([]); // face-up, not yet matched
  const [matched, setMatched] = useState<boolean[]>(() => new Array(16).fill(false));
  const [moves, setMoves] = useState(0);
  const [pairs, setPairs] = useState(0);
  const [missFlash, setMissFlash] = useState<number[]>([]);
  const [justMatched, setJustMatched] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const lockRef = useRef(false);
  const flipsRef = useRef<number[]>([]);
  const openRef = useRef<number[]>([]);
  const matchedRef = useRef<boolean[]>(new Array(16).fill(false));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);

  // Board is the largest square that fits.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize(Math.floor(Math.min(r.width, r.height, 560)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function later(fn: () => void, ms: number) {
    timers.current.push(setTimeout(fn, ms));
  }

  function tap(i: number) {
    if (done || lockRef.current) return;
    if (matchedRef.current[i] || openRef.current.includes(i)) return; // same card twice
    if (flipsRef.current.length >= MEMORY_MAX_FLIPS) return;
    flipsRef.current.push(i);
    onProof?.({ flips: [...flipsRef.current] });
    playSound("flip");

    const nowOpen = [...openRef.current, i];
    openRef.current = nowOpen;
    setOpen(nowOpen);
    if (nowOpen.length < 2) return;

    // second card: check the pair, block further taps meanwhile
    lockRef.current = true;
    setMoves((m) => m + 1);
    const [a, b] = nowOpen;
    if (layout[a] === layout[b]) {
      later(() => {
        const m = matchedRef.current.slice();
        m[a] = m[b] = true;
        matchedRef.current = m;
        setMatched(m);
        openRef.current = [];
        setOpen([]);
        setJustMatched([a, b]);
        const found = m.filter(Boolean).length / 2;
        setPairs(found);
        onScore(found * MEMORY_SCORING.pair);
        playSound("match");
        lockRef.current = false;
        if (found === MEMORY_ITEMS.length) {
          setDone(true);
          later(() => playSound("sparkle"), 250);
          onEnd(0, "complete", { celebrateMs: 1500 });
        }
      }, 320);
    } else {
      const hold = MISMATCH_MS[level];
      later(() => {
        setMissFlash([a, b]);
        playSound("miss");
      }, Math.min(420, hold - 200));
      later(() => {
        openRef.current = [];
        setOpen([]);
        setMissFlash([]);
        lockRef.current = false;
      }, hold);
    }
  }

  const hurry = timeLeft <= 10 && !done;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]" data-nosound>
      <div className="mb-2 flex items-center justify-center gap-3 text-base font-semibold" data-testid="memory-stats">
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">
          {t.memory.pairs} <span className="tabular-nums text-brand" data-testid="memory-pairs">{pairs}/8</span>
        </span>
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">
          {t.memory.moves} <span className="tabular-nums text-aqua" data-testid="memory-moves">{moves}</span>
        </span>
        {hurry && <span className="animate-pulse font-bold text-red-300">{t.play.hurry}</span>}
      </div>

      <div ref={boxRef} className="relative grid min-h-0 flex-1 place-items-center">
        <div
          className="grid grid-cols-4 gap-[2.2%]"
          style={{ width: size, height: size, visibility: size ? "visible" : "hidden" }}
          data-testid="memory-board"
        >
          {layout.map((item, i) => {
            const isMatched = matched[i];
            const isOpen = isMatched || open.includes(i);
            const name = MEMORY_ITEMS[item];
            return (
              <button
                key={i}
                type="button"
                data-card={i}
                data-open={isOpen ? "1" : "0"}
                data-matched={isMatched ? "1" : "0"}
                aria-label={isOpen ? t.memory.cars[name] : t.memory.cardBack}
                aria-pressed={isOpen}
                onClick={() => tap(i)}
                className={`flip-card relative aspect-square w-full ${done ? "memory-wave" : ""}`}
                style={done ? { animationDelay: `${(i % 4) * 60 + Math.floor(i / 4) * 60}ms` } : undefined}
              >
                <span className={`flip-inner ${isOpen ? "is-open" : ""}`}>
                  {/* back */}
                  <span className="flip-face overflow-hidden rounded-[14%] border-2 border-brand bg-coal shadow-[0_4px_0_#000,0_0_14px_rgba(255,213,0,0.18)]">
                    <span className="absolute inset-0 bg-[repeating-linear-gradient(45deg,rgba(255,213,0,0.10)_0_6px,transparent_6px_14px)]" />
                    <span className="absolute inset-[9%] rounded-[12%] border border-brand/40" />
                    <span className="absolute left-[14%] top-[14%] h-[14%] w-[14%] rounded-full border border-white/50 bg-white/10" />
                    <span className="absolute bottom-[16%] right-[14%] h-[9%] w-[9%] rounded-full bg-aqua/60" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/waschengel-logo.webp" alt="" draggable={false} className="absolute left-1/2 top-1/2 w-[86%] -translate-x-1/2 -translate-y-1/2 select-none" />
                  </span>
                  {/* face */}
                  <span
                    className={`flip-face flip-front overflow-hidden rounded-[14%] border-[3px] bg-gradient-to-br ${MEMORY_TINT[name]} ${
                      isMatched ? "border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.6)]" : "border-white shadow-[0_4px_0_rgba(0,0,0,0.6)]"
                    } ${missFlash.includes(i) ? "memory-miss" : ""} ${justMatched.includes(i) ? "memory-match" : ""}`}
                  >
                    <MemoryItemArt item={name} className="absolute inset-[6%] h-[88%] w-[88%]" />
                    {isMatched && (
                      <span className="absolute right-[4%] top-[4%] grid h-[24%] w-[24%] place-items-center rounded-full bg-emerald-400 text-[0.7em] font-bold text-ink shadow">
                        ✓
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {done && (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: 22 }, (_, k) => (
              <span
                key={k}
                className="absolute top-0 block rounded-sm"
                style={{
                  left: `${(k * 41) % 100}%`,
                  width: 7 + (k % 3) * 3,
                  height: 10 + (k % 3) * 4,
                  background: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
                  animation: `confetti-fall ${1.4 + (k % 4) * 0.3}s ${(k % 6) * 0.08}s ease-in both`,
                }}
              />
            ))}
            <div className="absolute inset-0 grid place-items-center">
              <div className="animate-pop-in rounded-full border-2 border-brand bg-ink/85 px-6 py-3 text-3xl font-bold text-brand shadow-[0_0_40px_rgba(255,213,0,0.45)]">
                {t.memory.allFound}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
