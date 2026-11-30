"use client";
import { useEffect, useRef, useState } from "react";
import { BUBBLE_POINTS } from "@/lib/games";
import type { GameProps } from "@/components/GameScreen";

// Bubble Pop Challenge: tap soap bubbles before they vanish.
// Blue +10, golden +25, dirty −15 (score never drops below 0).

type Kind = keyof typeof BUBBLE_POINTS;
interface Bubble { id: number; x: number; y: number; size: number; kind: Kind; born: number; life: number; popped: boolean }
interface Floater { id: number; x: number; y: number; text: string; good: boolean }

function pickKind(): Kind {
  const r = Math.random();
  return r < 0.1 ? "golden" : r < 0.26 ? "dirty" : "normal";
}

export function BubblePopGame({ onScore, timeLeft }: GameProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const scoreRef = useRef(0);
  const idRef = useRef(0);
  const startRef = useRef(performance.now());
  const onScoreRef = useRef(onScore);
  onScoreRef.current = onScore;

  // Spawner: gets faster as the clock runs down
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      const area = areaRef.current;
      const elapsed = (performance.now() - startRef.current) / 1000;
      const progress = Math.min(1, elapsed / 30);
      if (area) {
        const { width, height } = area.getBoundingClientRect();
        const size = Math.round(Math.min(width, 420) * (0.17 + Math.random() * 0.07));
        const now = performance.now();
        setBubbles((list) => {
          const alive = list.filter((b) => !b.popped || now - b.born < b.life + 400);
          if (alive.filter((b) => !b.popped).length >= 7) return alive;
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
            { id: ++idRef.current, x, y, size, kind: pickKind(), born: now, life: 1700 - progress * 650, popped: false },
          ];
        });
      }
      timer = setTimeout(spawn, 620 - progress * 300);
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
    setBubbles((list) => list.map((x) => (x.id === b.id ? { ...x, popped: true, life: performance.now() - x.born } : x)));
    const fid = ++idRef.current;
    setFloaters((f) => [...f, { id: fid, x: b.x + b.size / 2, y: b.y, text: delta > 0 ? `+${delta}` : `${delta}`, good: delta > 0 }]);
    setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== fid)), 800);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div
        ref={areaRef}
        data-testid="bubble-area"
        className="relative min-h-0 flex-1 overflow-hidden rounded-3xl border-2 border-brand/60 bg-[radial-gradient(ellipse_at_bottom,#0e3a66_0%,#0b1626_55%,#0a0a0b_100%)]"
        style={{ touchAction: "none" }}
      >
        {/* soft light rays */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,0.05)_45%,transparent_60%)]" />
        {bubbles.map((b) => (
          <BubbleButton key={b.id} b={b} onPop={pop} />
        ))}
        {floaters.map((f) => (
          <span
            key={f.id}
            className={`pointer-events-none absolute -translate-x-1/2 text-3xl font-bold ${f.good ? "text-brand" : "text-red-400"}`}
            style={{ left: f.x, top: f.y, animation: "floater 0.8s ease-out forwards", textShadow: "0 2px 0 rgba(0,0,0,0.6)" }}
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
        @keyframes bubble-pop { 0% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.6); opacity: 0 } }
        @keyframes bubble-fade { 0%, 70% { opacity: 1 } 100% { opacity: 0.15; transform: scale(0.85) } }
      `}</style>
    </div>
  );
}

const FILL: Record<Kind, string> = {
  normal:
    "radial-gradient(circle at 30% 28%, #fff 0 9%, rgba(200,240,255,0.85) 18%, rgba(60,160,255,0.55) 50%, rgba(140,80,255,0.6) 82%, rgba(255,255,255,0.85) 100%)",
  golden: "radial-gradient(circle at 30% 28%, #fffbe0 0 10%, #ffe45c 30%, #ffc400 65%, #d18a00 100%)",
  dirty: "radial-gradient(circle at 30% 28%, #d9c3a0 0 8%, #8a6a3c 35%, #5a4020 75%, #3b2a14 100%)",
};

function Dot({ kind }: { kind: Kind }) {
  return <span className="inline-block h-3 w-3 rounded-full align-middle" style={{ background: FILL[kind] }} />;
}

function BubbleButton({ b, onPop }: { b: Bubble; onPop: (b: Bubble) => void }) {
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
        // generous invisible hit area for fingers
        padding: 0,
        animation: b.popped
          ? "bubble-pop 0.3s ease-out forwards"
          : `bubble-in 0.25s ease-out, bubble-fade ${b.life}ms linear forwards`,
      }}
    >
      <span
        className="block h-full w-full rounded-full"
        style={{
          background: FILL[b.kind],
          boxShadow:
            b.kind === "golden"
              ? "0 0 24px rgba(255,213,0,0.8), inset 0 0 10px rgba(255,255,255,0.6)"
              : b.kind === "dirty"
                ? "inset 0 0 10px rgba(0,0,0,0.5)"
                : "0 0 16px rgba(80,170,255,0.5), inset 0 0 10px rgba(255,255,255,0.5)",
          animation: "bubble-wobble 1.6s ease-in-out infinite",
        }}
      />
      {b.kind === "golden" && <span className="absolute text-[45%] text-white drop-shadow">★</span>}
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
