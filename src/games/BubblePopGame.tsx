"use client";
import { useEffect, useRef, useState } from "react";
import { BUBBLE_POINTS } from "@/lib/games";
import type { GameProps } from "@/components/GameScreen";
import { playSound } from "@/lib/client/sound";
import { fill as fillText, getT } from "@/i18n";
import { Bubbles } from "@/components/Bubbles";

// Bubble Pop Challenge: tap soap bubbles before they vanish.
// Blue +10, golden +25, dirty −15 (score never drops below 0).

type Kind = keyof typeof BUBBLE_POINTS;
interface Bubble { id: number; x: number; y: number; size: number; kind: Kind; born: number; life: number; popped: boolean; hue: number }
interface Floater { id: number; x: number; y: number; text: string; good: boolean; combo?: boolean }
interface Burst { id: number; x: number; y: number; size: number; color: string }

const COMBO_WINDOW_MS = 900;
// rainbow soap film colours for normal bubbles
const HUES = [200, 190, 265, 320, 160, 215];

/** Per level: bubble life + spawn gap factors (lower = faster), dirty share, size, max on screen. */
const LEVEL_SETTINGS = {
  1: { life: 1, gap: 1, dirty: 0.16, size: 1, max: 7 },
  2: { life: 0.84, gap: 0.84, dirty: 0.23, size: 0.94, max: 8 },
  3: { life: 0.72, gap: 0.74, dirty: 0.3, size: 0.88, max: 9 },
} as const;

function pickKind(dirty: number): Kind {
  const r = Math.random();
  return r < 0.1 ? "golden" : r < 0.1 + dirty ? "dirty" : "normal";
}

export function BubblePopGame({ onScore, timeLeft, level }: GameProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const comboRef = useRef({ count: 0, last: 0 });
  const scoreRef = useRef(0);
  const idRef = useRef(0);
  const startRef = useRef(performance.now());
  const onScoreRef = useRef(onScore);
  onScoreRef.current = onScore;
  const levelRef = useRef(level);
  levelRef.current = level;

  // Spawner: gets faster as the clock runs down
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      const area = areaRef.current;
      const elapsed = (performance.now() - startRef.current) / 1000;
      const progress = Math.min(1, elapsed / 30);
      const L = LEVEL_SETTINGS[levelRef.current];
      if (area) {
        const { width, height } = area.getBoundingClientRect();
        const size = Math.round(Math.min(width, 420) * (0.17 + Math.random() * 0.07) * L.size);
        const now = performance.now();
        setBubbles((list) => {
          const alive = list.filter((b) => !b.popped || now - b.born < b.life + 400);
          if (alive.filter((b) => !b.popped).length >= L.max) return alive;
          // avoid heavy overlap with live bubbles
          let x = 0;
          let y = 0;
          for (let i = 0; i < 12; i++) {
            x = Math.random() * (width - size);
            y = Math.random() * (height - size);
            if (!alive.some((b) => !b.popped && Math.hypot(b.x - x, b.y - y) < (b.size + size) / 2)) break;
          }
          return [
            ...alive,
            { id: ++idRef.current, x, y, size, kind: pickKind(L.dirty), born: now, life: (1700 - progress * 650) * L.life, popped: false, hue: HUES[idRef.current % HUES.length] },
          ];
        });
      }
      timer = setTimeout(spawn, (620 - progress * 300) * L.gap);
    };
    spawn();
    return () => clearTimeout(timer);
  }, []);

  // Remove expired bubbles
  useEffect(() => {
    const id = setInterval(() => {
      const now = performance.now();
      setBubbles((list) => list.filter((b) => (b.popped ? now - b.born < b.life + 400 : now - b.born < b.life)));
      setFloaters((f) => f.slice(-8));
    }, 120);
    return () => clearInterval(id);
  }, []);

  const pop = (b: Bubble) => {
    if (b.popped) return;
    const delta = BUBBLE_POINTS[b.kind];
    scoreRef.current = Math.max(0, scoreRef.current + delta);
    onScoreRef.current(scoreRef.current);
    if (navigator.vibrate) navigator.vibrate(b.kind === "dirty" ? 80 : 15);
    const now = performance.now();
    // combo: good pops in quick succession (visual + sound feedback only, scoring unchanged)
    const combo = comboRef.current;
    if (b.kind === "dirty") combo.count = 0;
    else {
      combo.count = now - combo.last < COMBO_WINDOW_MS ? combo.count + 1 : 1;
      combo.last = now;
    }
    if (b.kind === "dirty") playSound("bad");
    else if (b.kind === "golden") playSound("golden");
    else playSound("pop", combo.count);
    setBubbles((list) => list.map((x) => (x.id === b.id ? { ...x, popped: true, life: now - x.born } : x)));
    const fid = ++idRef.current;
    const cx = b.x + b.size / 2;
    const cy = b.y + b.size / 2;
    const add: Floater[] = [{ id: fid, x: cx, y: b.y, text: delta > 0 ? `+${delta}` : `${delta}`, good: delta > 0 }];
    if (combo.count >= 3 && b.kind !== "dirty") {
      add.push({ id: ++idRef.current, x: cx, y: b.y - 34, text: fillText(getT().play.comboText, { n: combo.count }), good: true, combo: true });
      setTimeout(() => playSound("combo", combo.count), 60);
    }
    setFloaters((f) => [...f, ...add]);
    const ids = add.map((a) => a.id);
    setTimeout(() => setFloaters((f) => f.filter((x) => !ids.includes(x.id))), 900);
    const color = b.kind === "golden" ? "#ffd500" : b.kind === "dirty" ? "#7a5a30" : `hsl(${b.hue} 90% 75%)`;
    setBursts((l) => [...l, { id: fid, x: cx, y: cy, size: b.size, color }]);
    setTimeout(() => setBursts((l) => l.filter((x) => x.id !== fid)), 550);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div
        ref={areaRef}
        data-testid="bubble-area"
        data-nosound
        className="relative min-h-0 flex-1 overflow-hidden rounded-3xl border-2 border-brand/60 bg-[radial-gradient(ellipse_at_bottom,#0e3a66_0%,#0b1626_55%,#0a0a0b_100%)]"
        style={{ touchAction: "none" }}
      >
        <Bubbles className="opacity-40" />
        {/* soft light rays */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,0.05)_45%,transparent_60%)]" />
        {bubbles.map((b) => (
          <BubbleButton key={b.id} b={b} onPop={pop} />
        ))}
        {bursts.map((p) => (
          <PopBurst key={p.id} p={p} />
        ))}
        {floaters.map((f) => (
          <span
            key={f.id}
            className={`pointer-events-none absolute -translate-x-1/2 whitespace-nowrap font-bold ${
              f.combo ? "bg-gradient-to-r from-pink-400 via-brand to-aqua bg-clip-text text-2xl text-transparent" : f.good ? "text-3xl text-brand" : "text-3xl text-red-400"
            }`}
            style={{
              left: f.x,
              top: f.y,
              animation: f.combo ? "combo-pop 0.9s ease-out forwards" : "floater 0.8s ease-out forwards",
              textShadow: f.combo ? undefined : "0 2px 0 rgba(0,0,0,0.6)",
              filter: f.combo ? "drop-shadow(0 2px 0 rgba(0,0,0,0.7))" : undefined,
            }}
          >
            {f.text}
          </span>
        ))}
        {timeLeft <= 5 && <div aria-hidden className="pointer-events-none absolute inset-0 animate-pulse rounded-3xl ring-4 ring-inset ring-red-500/40" />}
      </div>
      <div className="mt-2 flex justify-center gap-4 text-sm text-white/75">
        <span><Dot kind="normal" /> +10</span>
        <span><Dot kind="golden" /> +25</span>
        <span><Dot kind="dirty" /> −15</span>
      </div>
      <style>{`
        @keyframes floater { from { transform: translate(-50%, 0); opacity: 1 } to { transform: translate(-50%, -60px); opacity: 0 } }
        @keyframes bubble-in { from { transform: scale(0.2); opacity: 0 } to { transform: scale(1); opacity: 1 } }
        @keyframes bubble-wobble { 0%,100% { border-radius: 50% } 50% { border-radius: 47% 53% 52% 48% / 52% 46% 54% 48% } }
        @keyframes bubble-pop { 0% { transform: scale(1); opacity: 1 } 40% { transform: scale(1.25); opacity: 0.6 } 100% { transform: scale(1.5); opacity: 0 } }
        @keyframes combo-pop { 0% { transform: translate(-50%, 0) scale(0.4); opacity: 0 } 25% { transform: translate(-50%, -10px) scale(1.25); opacity: 1 } 100% { transform: translate(-50%, -50px) scale(1); opacity: 0 } }
        @keyframes ring-out { from { transform: translate(-50%, -50%) scale(0.6); opacity: 0.9 } to { transform: translate(-50%, -50%) scale(1.5); opacity: 0 } }
        @keyframes golden-spin { to { transform: rotate(360deg) } }
        @keyframes bubble-fade { 0%, 70% { opacity: 1 } 100% { opacity: 0.15; transform: scale(0.85) } }
      `}</style>
    </div>
  );
}

function fill(kind: Kind, hue = 200) {
  if (kind === "golden") return "radial-gradient(circle at 32% 28%, #fffbe0 0 10%, #ffe45c 30%, #ffc400 62%, #d18a00 92%, #fff1a0 100%)";
  if (kind === "dirty") return "radial-gradient(circle at 30% 28%, #d9c3a0 0 8%, #8a6a3c 35%, #5a4020 75%, #3b2a14 100%)";
  // thin soap film: transparent centre, colourful rim
  return `radial-gradient(circle at 50% 55%, hsl(${hue} 90% 70% / 0.12) 0 45%, hsl(${hue} 95% 65% / 0.35) 68%, hsl(${(hue + 70) % 360} 95% 70% / 0.75) 86%, hsl(${(hue + 140) % 360} 100% 85% / 0.95) 100%)`;
}

function Dot({ kind }: { kind: Kind }) {
  return <span className="inline-block h-3 w-3 rounded-full align-middle" style={{ background: kind === "normal" ? "radial-gradient(circle, #7dd3fc, #a78bfa)" : fill(kind) }} />;
}

const DROPS = Array.from({ length: 8 }, (_, i) => (360 / 8) * i + 10);

function PopBurst({ p }: { p: Burst }) {
  return (
    <div aria-hidden className="pointer-events-none absolute" style={{ left: p.x, top: p.y }}>
      <span
        className="absolute left-0 top-0 block rounded-full border-[3px]"
        style={{ width: p.size, height: p.size, borderColor: p.color, animation: "ring-out 0.4s ease-out forwards" }}
      />
      {DROPS.map((a, i) => (
        <span
          key={i}
          className="absolute left-0 top-0 block rounded-full"
          style={{
            width: i % 2 ? 7 : 10,
            height: i % 2 ? 7 : 10,
            background: p.color,
            boxShadow: "inset -1px -1px 2px rgba(0,0,0,0.25), 0 0 6px rgba(255,255,255,0.5)",
            ["--a" as string]: `${a}deg`,
            ["--d" as string]: `${p.size * (0.55 + (i % 3) * 0.12)}px`,
            animation: "burst-out 0.5s ease-out forwards",
          }}
        />
      ))}
    </div>
  );
}

function BubbleButton({ b, onPop }: { b: Bubble; onPop: (b: Bubble) => void }) {
  const golden = b.kind === "golden";
  return (
    <button
      type="button"
      aria-label={`${b.kind} bubble`}
      data-kind={b.kind}
      disabled={b.popped}
      onPointerDown={(e) => {
        e.preventDefault();
        onPop(b);
      }}
      className="absolute grid place-items-center rounded-full"
      style={{
        left: b.x,
        top: b.y,
        width: b.size,
        height: b.size,
        padding: 0,
        animation: b.popped
          ? "bubble-pop 0.3s ease-out forwards"
          : `bubble-in 0.25s ease-out, bubble-fade ${b.life}ms linear forwards`,
      }}
    >
      {golden && (
        <span
          aria-hidden
          className="absolute -inset-[35%] rounded-full"
          style={{
            background: "repeating-conic-gradient(rgba(255,213,0,0.45) 0 12deg, transparent 12deg 30deg)",
            maskImage: "radial-gradient(circle, #000 35%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(circle, #000 35%, transparent 70%)",
            animation: "golden-spin 3s linear infinite",
          }}
        />
      )}
      <span
        className="relative block h-full w-full rounded-full"
        style={{
          background: fill(b.kind, b.hue),
          boxShadow: golden
            ? "0 0 28px rgba(255,213,0,0.9), inset 0 0 12px rgba(255,255,255,0.7)"
            : b.kind === "dirty"
              ? "inset 0 0 10px rgba(0,0,0,0.5), 0 3px 8px rgba(0,0,0,0.4)"
              : `0 0 18px hsl(${b.hue} 90% 60% / 0.45), inset 0 0 14px rgba(255,255,255,0.35)`,
          animation: "bubble-wobble 1.6s ease-in-out infinite",
        }}
      >
        {/* reflections */}
        <span className="absolute left-[16%] top-[12%] block h-[30%] w-[22%] -rotate-[35deg] rounded-[50%] bg-white/85 blur-[0.5px]" />
        <span className="absolute left-[42%] top-[13%] block h-[8%] w-[8%] rounded-full bg-white/80" />
        {b.kind !== "dirty" && <span className="absolute bottom-[12%] right-[18%] block h-[10%] w-[26%] -rotate-[35deg] rounded-[50%] bg-white/30" />}
      </span>
      {golden && <span className="absolute text-[45%] text-white drop-shadow-[0_1px_2px_rgba(160,90,0,0.9)]">★</span>}
      {b.kind === "dirty" && (
        <svg viewBox="0 0 40 40" className="absolute h-[70%] w-[70%] opacity-90" aria-hidden>
          <circle cx="14" cy="15" r="5" fill="#2b1d0c" />
          <circle cx="26" cy="22" r="6.5" fill="#2b1d0c" />
          <circle cx="15" cy="28" r="3.2" fill="#3a2810" />
          <circle cx="28" cy="10" r="2.5" fill="#3a2810" />
        </svg>
      )}
    </button>
  );
}
