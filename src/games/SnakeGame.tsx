"use client";
import { useEffect, useRef } from "react";
import { SNAKE_POINTS } from "@/lib/games";
import type { GameProps } from "@/components/GameScreen";
import { useI18n } from "@/i18n";
import { playSound } from "@/lib/client/sound";

// WaschEngel Snake: a cleaning hose that grows by collecting soap bubbles,
// sponges and cleaning products. Walls wrap around; biting yourself ends the game.
// Levels: every level the hose gets faster and more traffic cones appear.

const COLS = 15;
const ROWS = 15;
type Dir = { x: number; y: number };
type Cell = { x: number; y: number };
type ItemKind = "bubble" | "sponge" | "spray" | "soap";
type Item = Cell & { kind: ItemKind; born: number };

const DIRS: Record<string, Dir> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const KINDS: ItemKind[] = ["bubble", "sponge", "spray", "soap"];
/** Per level: speed factor (lower = faster), fastest step and number of cones. */
const LEVEL_SETTINGS = {
  1: { speed: 1, minStep: 95, cones: 0 },
  2: { speed: 0.86, minStep: 84, cones: 3 },
  3: { speed: 0.74, minStep: 72, cones: 6 },
} as const;

function DirButton({ d, label, rot, onTurn }: { d: Dir; label: string; rot: number; onTurn: (d: Dir) => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        onTurn(d);
      }}
      className="grid h-16 w-16 place-items-center rounded-full border-[3px] border-brand bg-[radial-gradient(circle_at_35%_30%,rgba(255,213,0,0.25),rgba(255,213,0,0.04))] text-brand shadow-[0_4px_0_#7a5a00,0_0_16px_rgba(255,213,0,0.2)] transition-transform active:translate-y-1 active:bg-brand/25 active:shadow-[0_1px_0_#7a5a00]"
    >
      <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${rot}deg)` }}>
        <path d="M12 19V5M6 11l6-6 6 6" />
      </svg>
    </button>
  );
}

export function SnakeGame({ onScore, onEnd, level }: GameProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<Dir[]>([]);
  const onScoreRef = useRef(onScore);
  const onEndRef = useRef(onEnd);
  onScoreRef.current = onScore;
  onEndRef.current = onEnd;
  const levelRef = useRef(level);
  levelRef.current = level;

  const turn = (d: Dir) => {
    const q = queueRef.current;
    if (q.length < 3) q.push(d);
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    let size = 300;
    let cell = 20;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      size = Math.floor(Math.min(r.width, r.height));
      cell = size / COLS;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let snake: Cell[] = [
      { x: 5, y: 7 },
      { x: 4, y: 7 },
      { x: 3, y: 7 },
    ];
    let dir: Dir = DIRS.right;
    let prev: Cell[] = snake.map((c) => ({ ...c }));
    let score = 0;
    let grow = 0;
    let dead = false;
    const items: Item[] = [];
    const cones: (Cell & { born: number })[] = [];
    const particles: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
    const rings: { x: number; y: number; life: number }[] = [];
    const texts: { x: number; y: number; life: number }[] = [];
    const FONT = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

    const free = (x: number, y: number) =>
      !snake.some((s) => s.x === x && s.y === y) && !items.some((i) => i.x === x && i.y === y) && !cones.some((c) => c.x === x && c.y === y);
    // wrapped distance, so a cone never pops up right in front of the nozzle
    const near = (a: Cell, b: Cell, d: number) => {
      const dx = Math.min(Math.abs(a.x - b.x), COLS - Math.abs(a.x - b.x));
      const dy = Math.min(Math.abs(a.y - b.y), ROWS - Math.abs(a.y - b.y));
      return dx + dy <= d;
    };
    const addCone = () => {
      for (let tries = 0; tries < 200; tries++) {
        const x = Math.floor(Math.random() * COLS);
        const y = Math.floor(Math.random() * ROWS);
        if (!free(x, y) || near({ x, y }, snake[0], 4)) continue;
        // keep cones apart so the board never gets blocked
        if (cones.some((c) => near(c, { x, y }, 2))) continue;
        cones.push({ x, y, born: performance.now() });
        return;
      }
    };
    const stepFor = () => {
      const L = LEVEL_SETTINGS[levelRef.current];
      return Math.max(L.minStep, Math.round((170 - snake.length * 3) * L.speed));
    };
    const spawn = () => {
      for (let tries = 0; tries < 200; tries++) {
        const x = Math.floor(Math.random() * COLS);
        const y = Math.floor(Math.random() * ROWS);
        if (free(x, y)) {
          items.push({ x, y, kind: KINDS[Math.floor(Math.random() * KINDS.length)], born: performance.now() });
          return;
        }
      }
    };
    spawn();
    spawn();

    let stepMs = 170;
    let last = performance.now();
    let acc = 0;
    let raf = 0;

    const step = () => {
      if (cones.length < LEVEL_SETTINGS[levelRef.current].cones) addCone();
      stepMs = stepFor();
      let next = queueRef.current.shift();
      while (next && ((next.x === -dir.x && next.y === -dir.y) || (next.x === dir.x && next.y === dir.y))) {
        next = queueRef.current.shift();
      }
      if (next) dir = next;
      prev = snake.map((c) => ({ ...c }));
      const head = snake[0];
      const nh = { x: (head.x + dir.x + COLS) % COLS, y: (head.y + dir.y + ROWS) % ROWS };
      const body = grow > 0 ? snake : snake.slice(0, -1);
      const hitCone = cones.some((c) => c.x === nh.x && c.y === nh.y);
      if (hitCone || body.some((s) => s.x === nh.x && s.y === nh.y)) {
        dead = true;
        if (navigator.vibrate) navigator.vibrate(120);
        setTimeout(() => onEndRef.current(score, "crash", { detail: hitCone ? "cone" : "self" }), 450);
        return;
      }
      snake = [nh, ...snake];
      if (grow > 0) grow--;
      else snake.pop();
      if (prev.length < snake.length) prev.push({ ...prev[prev.length - 1] });

      const hit = items.findIndex((i) => i.x === nh.x && i.y === nh.y);
      if (hit >= 0) {
        items.splice(hit, 1);
        score += SNAKE_POINTS;
        grow += 1;
        onScoreRef.current(score);
        playSound("collect", score / SNAKE_POINTS);
        stepMs = stepFor();
        const colors = ["#bfe6ff", "#ffffff", "#ffd500", "#22d3ee"];
        for (let k = 0; k < 14; k++) {
          const a = (Math.PI * 2 * k) / 14 + Math.random() * 0.3;
          const sp = 1.4 + Math.random() * 1.6;
          particles.push({ x: (nh.x + 0.5) * cell, y: (nh.y + 0.5) * cell, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[k % colors.length] });
        }
        rings.push({ x: (nh.x + 0.5) * cell, y: (nh.y + 0.5) * cell, life: 1 });
        texts.push({ x: (nh.x + 0.5) * cell, y: nh.y * cell, life: 1 });
        spawn();
        if (items.length < 2) spawn();
      }
    };

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    };

    const drawItem = (it: Item, now: number) => {
      const cx = (it.x + 0.5) * cell;
      const cy = (it.y + 0.5) * cell + Math.sin(now / 300 + it.x) * cell * 0.06;
      // rAF timestamps can be slightly older than performance.now(): clamp so the size never goes negative
      const s = cell * Math.max(0.05, Math.min(1, (now - it.born) / 200));
      ctx.save();
      ctx.translate(cx, cy);
      if (it.kind === "bubble") {
        const g = ctx.createRadialGradient(-s * 0.15, -s * 0.15, s * 0.05, 0, 0, s * 0.42);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, "#8fd0ff");
        g.addColorStop(1, "#7a5cff");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === "sponge") {
        ctx.rotate(-0.2);
        ctx.fillStyle = "#ffcc00";
        ctx.strokeStyle = "#a87300";
        ctx.lineWidth = 1.5;
        roundRect(-s * 0.42, -s * 0.28, s * 0.84, s * 0.56, s * 0.14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#c98a00";
        for (const [px, py] of [[-0.2, -0.05], [0.05, 0.08], [0.22, -0.08]]) {
          ctx.beginPath();
          ctx.arc(px * s, py * s, s * 0.05, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-s * 0.2, -s * 0.32, s * 0.12, 0, Math.PI * 2);
        ctx.arc(s * 0.05, -s * 0.36, s * 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === "spray") {
        ctx.fillStyle = "#2f9bff";
        roundRect(-s * 0.2, -s * 0.12, s * 0.4, s * 0.52, s * 0.08);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        roundRect(-s * 0.12, -s * 0.38, s * 0.22, s * 0.26, s * 0.04);
        ctx.fill();
        ctx.fillRect(s * 0.08, -s * 0.36, s * 0.2, s * 0.08);
        ctx.fillStyle = "#ffd500";
        ctx.beginPath();
        ctx.arc(0, s * 0.14, s * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // soap bottle
        ctx.fillStyle = "#22d3ee";
        roundRect(-s * 0.22, -s * 0.2, s * 0.44, s * 0.58, s * 0.14);
        ctx.fill();
        ctx.fillStyle = "#f472b6";
        ctx.fillRect(-s * 0.08, -s * 0.36, s * 0.16, s * 0.18);
        ctx.fillStyle = "#ffffff";
        roundRect(-s * 0.14, -s * 0.02, s * 0.28, s * 0.18, s * 0.04);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawCone = (c: Cell & { born: number }, now: number) => {
      const k = Math.max(0.05, Math.min(1, (now - c.born) / 350));
      const pop = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.35 : 1;
      const s = cell * k * pop;
      const cx = (c.x + 0.5) * cell;
      const cy = (c.y + 0.5) * cell;
      ctx.save();
      ctx.translate(cx, cy);
      // warning glow
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 0.8);
      glow.addColorStop(0, `rgba(255,90,0,${0.28 + Math.sin(now / 200 + c.x) * 0.08})`);
      glow.addColorStop(1, "rgba(255,90,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.8, 0, Math.PI * 2);
      ctx.fill();
      // base
      ctx.fillStyle = "#3a2a20";
      roundRect(-s * 0.42, s * 0.26, s * 0.84, s * 0.16, s * 0.05);
      ctx.fill();
      // cone body
      ctx.fillStyle = "#ff6a00";
      ctx.strokeStyle = "#7a2e00";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -s * 0.42);
      ctx.lineTo(s * 0.08, -s * 0.42);
      ctx.lineTo(s * 0.32, s * 0.28);
      ctx.lineTo(-s * 0.32, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // reflective stripes
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -s * 0.15);
      ctx.lineTo(s * 0.15, -s * 0.15);
      ctx.lineTo(s * 0.2, 0);
      ctx.lineTo(-s * 0.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.1);
      ctx.lineTo(s * 0.24, s * 0.1);
      ctx.lineTo(s * 0.28, s * 0.2);
      ctx.lineTo(-s * 0.28, s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number, t: number) => {
      ctx.clearRect(0, 0, size, size);
      // board: wet wash-bay tiles
      ctx.save();
      roundRect(0, 0, size, size, 16);
      ctx.clip();
      ctx.fillStyle = "#0d141d";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#111b27";
      for (let y = 0; y < ROWS; y++) for (let x = (y % 2); x < COLS; x += 2) ctx.fillRect(x * cell, y * cell, cell, cell);
      const sheen = ctx.createLinearGradient(0, 0, size, size);
      sheen.addColorStop(0, "rgba(34,211,238,0.10)");
      sheen.addColorStop(0.5, "rgba(34,211,238,0)");
      sheen.addColorStop(1, "rgba(47,155,255,0.12)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, size, size);
      // drifting light reflection
      const rx = ((now / 40) % (size * 2)) - size * 0.5;
      const ref = ctx.createLinearGradient(rx - size * 0.2, 0, rx + size * 0.2, size * 0.4);
      ref.addColorStop(0, "rgba(255,255,255,0)");
      ref.addColorStop(0.5, "rgba(255,255,255,0.04)");
      ref.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = ref;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      for (const it of items) {
        // soft pulsing glow under each collectible
        const gx = (it.x + 0.5) * cell;
        const gy = (it.y + 0.5) * cell;
        const gr = cell * (0.75 + Math.sin(now / 250 + it.x) * 0.08);
        const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        halo.addColorStop(0, it.kind === "sponge" ? "rgba(255,213,0,0.35)" : "rgba(34,211,238,0.35)");
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
        drawItem(it, now);
      }

      for (const c of cones) drawCone(c, now);

      // hose (interpolated between steps for smooth movement)
      const pts = snake.map((c, i) => {
        const p = prev[i] ?? c;
        let dx = c.x - p.x;
        let dy = c.y - p.y;
        if (Math.abs(dx) > 1) dx = 0; // wrapped: don't slide across the board
        if (Math.abs(dy) > 1) dy = 0;
        const k = dead ? 1 : t;
        return { x: (c.x - dx + dx * k + 0.5) * cell, y: (c.y - dy + dy * k + 0.5) * cell, wrapped: Math.abs(c.x - p.x) > 1 || Math.abs(c.y - p.y) > 1 };
      });
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const strokeHose = (width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        pts.forEach((p, i) => {
          const q = pts[i - 1];
          if (i === 0 || (q && (Math.abs(p.x - q.x) > cell * 1.5 || Math.abs(p.y - q.y) > cell * 1.5))) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      };
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = cell * 0.35;
      ctx.shadowOffsetY = cell * 0.12;
      strokeHose(cell * 0.8, "#7a4f00");
      ctx.restore();
      strokeHose(cell * 0.64, dead ? "#d0a000" : "#ffc400");
      strokeHose(cell * 0.4, dead ? "#e0b400" : "#ffd84a");
      strokeHose(cell * 0.14, "rgba(255,250,200,0.85)");
      // hose ribs
      ctx.strokeStyle = "rgba(140,90,0,0.55)";
      ctx.lineWidth = Math.max(1, cell * 0.07);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const q = pts[i - 1];
        if (Math.abs(p.x - q.x) > cell * 1.5 || Math.abs(p.y - q.y) > cell * 1.5) continue;
        const ang = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2;
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * cell * 0.3, my + Math.sin(ang) * cell * 0.3);
        ctx.lineTo(mx - Math.cos(ang) * cell * 0.3, my - Math.sin(ang) * cell * 0.3);
        ctx.stroke();
      }
      // brass connector at the tail
      const tail = pts[pts.length - 1];
      ctx.fillStyle = "#c9a227";
      ctx.strokeStyle = "#6b5200";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tail.x, tail.y, cell * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(tail.x - cell * 0.08, tail.y - cell * 0.08, cell * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // nozzle
      const h = pts[0];
      const ang = Math.atan2(dir.y, dir.x);
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#ffd500";
      ctx.strokeStyle = "#8a5a00";
      ctx.lineWidth = 2;
      roundRect(-cell * 0.42, -cell * 0.4, cell * 0.8, cell * 0.8, cell * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#c9d1db";
      roundRect(cell * 0.3, -cell * 0.18, cell * 0.36, cell * 0.36, 3);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(cell * 0.05, -cell * 0.18, cell * 0.09, 0, Math.PI * 2);
      ctx.arc(cell * 0.05, cell * 0.18, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
      // water spray
      if (!dead) {
        ctx.fillStyle = "rgba(180,225,255,0.7)";
        for (let k = 0; k < 4; k++) {
          const d = cell * (0.8 + ((now / 90 + k * 0.7) % 1) * 0.6);
          ctx.beginPath();
          ctx.arc(d, (k - 1.5) * cell * 0.12, cell * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, cell * 0.12 * p.life + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const r of rings) {
        ctx.globalAlpha = Math.max(0, r.life);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = cell * 0.12 * r.life;
        ctx.beginPath();
        ctx.arc(r.x, r.y, cell * (0.4 + (1 - r.life) * 1.1), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const tx of texts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, tx.life * 1.5));
        ctx.font = `700 ${cell * 0.75}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = cell * 0.16;
        ctx.strokeStyle = "rgba(0,0,0,0.75)";
        const ty = tx.y - (1 - tx.life) * cell * 1.2;
        ctx.strokeText(`+${SNAKE_POINTS}`, tx.x, ty);
        ctx.fillStyle = "#ffd500";
        ctx.fillText(`+${SNAKE_POINTS}`, tx.x, ty);
      }
      ctx.globalAlpha = 1;
      if (dead) {
        ctx.fillStyle = "rgba(255,60,60,0.18)";
        roundRect(0, 0, size, size, 16);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (!dead) {
        acc += Math.min(dt, 250);
        while (acc >= stepMs && !dead) {
          acc -= stepMs;
          step();
        }
      }
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= dt / 500;
      }
      for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
      for (const r of rings) r.life -= dt / 400;
      for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);
      for (const tx of texts) tx.life -= dt / 800;
      for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
      try {
        draw(now, Math.min(1, acc / stepMs));
      } catch (err) {
        console.error(err); // never let a drawing glitch freeze the game
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowUp: DIRS.up, ArrowDown: DIRS.down, ArrowLeft: DIRS.left, ArrowRight: DIRS.right,
        w: DIRS.up, s: DIRS.down, a: DIRS.left, d: DIRS.right,
      };
      const d = map[e.key];
      if (d) {
        e.preventDefault();
        turn(d);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Swipe anywhere on the board
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = touch.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.right : DIRS.left) : dy > 0 ? DIRS.down : DIRS.up);
    touch.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = () => {
    touch.current = null;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div
        ref={wrapRef}
        className="flex min-h-0 w-full flex-1 items-center justify-center"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: "none" }}
      >
        <canvas ref={canvasRef} data-testid="snake-canvas" className="rounded-2xl border-2 border-brand/70 shadow-[0_0_30px_rgba(255,213,0,0.15)]" />
      </div>
      <div className="mt-3 grid grid-cols-3 grid-rows-2 gap-x-3 gap-y-1" data-nosound>
        <div />
        <DirButton d={DIRS.up} label={t.play.up} rot={0} onTurn={turn} />
        <div />
        <DirButton d={DIRS.left} label={t.play.left} rot={-90} onTurn={turn} />
        <DirButton d={DIRS.down} label={t.play.down} rot={180} onTurn={turn} />
        <DirButton d={DIRS.right} label={t.play.right} rot={90} onTurn={turn} />
      </div>
    </div>
  );
}
