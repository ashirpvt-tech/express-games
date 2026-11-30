"use client";
import { useEffect, useRef, useState } from "react";
import type { GameProps } from "@/components/GameScreen";
import { ProgressBar } from "@/components/Hud";
import { t } from "@/i18n";
import { interiorScore, REGION_DONE } from "./interiorScoring";

// Interior Cleaning Challenge: swipe the sponge over the dirty seats,
// dashboard and floor mats to reveal the clean surfaces underneath.

interface Region { id: string; x: number; y: number; w: number; h: number; r: number }
const ASPECT = 3 / 4; // width / height
const REGIONS: Region[] = [
  { id: "dashboard", x: 0.04, y: 0.12, w: 0.92, h: 0.18, r: 0.04 },
  { id: "driverSeat", x: 0.06, y: 0.4, w: 0.38, h: 0.33, r: 0.06 },
  { id: "passengerSeat", x: 0.56, y: 0.4, w: 0.38, h: 0.33, r: 0.06 },
  { id: "leftMat", x: 0.08, y: 0.79, w: 0.36, h: 0.17, r: 0.03 },
  { id: "rightMat", x: 0.56, y: 0.79, w: 0.36, h: 0.17, r: 0.03 },
];
const BRUSH = 0.075; // sponge radius relative to width

// Deterministic pseudo random so the dirt looks the same each round
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function InteriorCleanGame({ onScore, onEnd, timeLeft }: GameProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;
  const cbRef = useRef({ onScore, onEnd });
  cbRef.current = { onScore, onEnd };

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const base = document.createElement("canvas");
    const dirt = document.createElement("canvas");
    let W = 300;
    let H = 400;
    let dpr = 1;

    // Sample points per region (normalised), cleaned flags survive resizes
    const points = REGIONS.map((rg) => {
      const pts: { x: number; y: number; clean: boolean }[] = [];
      const step = BRUSH * 0.85;
      const stepY = step * ASPECT;
      const inset = BRUSH * 0.35;
      for (let y = rg.y + inset * ASPECT; y <= rg.y + rg.h - inset * ASPECT + 1e-6; y += stepY) {
        for (let x = rg.x + inset; x <= rg.x + rg.w - inset + 1e-6; x += step) pts.push({ x, y, clean: false });
      }
      return pts;
    });
    const regionDone = REGIONS.map(() => false);
    let finished = false;
    let lastScore = -1;

    const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.roundRect(x * W, y * H, w * W, h * H, r * W);
    };

    function drawBase() {
      const c = base.getContext("2d")!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // cabin
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#23262d");
      bg.addColorStop(1, "#121317");
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      // windshield
      const sky = c.createLinearGradient(0, 0, 0, 0.13 * H);
      sky.addColorStop(0, "#7cc8ff");
      sky.addColorStop(1, "#d8f0ff");
      c.fillStyle = sky;
      c.beginPath();
      c.moveTo(0.1 * W, 0);
      c.lineTo(0.9 * W, 0);
      c.lineTo(0.98 * W, 0.13 * H);
      c.lineTo(0.02 * W, 0.13 * H);
      c.closePath();
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.beginPath();
      c.moveTo(0.62 * W, 0);
      c.lineTo(0.7 * W, 0);
      c.lineTo(0.6 * W, 0.13 * H);
      c.lineTo(0.52 * W, 0.13 * H);
      c.fill();
      // dashboard
      const dash = c.createLinearGradient(0, 0.12 * H, 0, 0.3 * H);
      dash.addColorStop(0, "#3a3d45");
      dash.addColorStop(1, "#24262c");
      c.fillStyle = dash;
      rr(c, 0.04, 0.12, 0.92, 0.18, 0.04);
      c.fill();
      // vents + screen
      c.fillStyle = "#15161a";
      for (const vx of [0.1, 0.8]) {
        rr(c, vx, 0.16, 0.1, 0.04, 0.01);
        c.fill();
      }
      const scr = c.createLinearGradient(0.4 * W, 0, 0.6 * W, 0);
      scr.addColorStop(0, "#0b3a5c");
      scr.addColorStop(1, "#22d3ee");
      c.fillStyle = scr;
      rr(c, 0.4, 0.15, 0.2, 0.08, 0.015);
      c.fill();
      c.fillStyle = "#ffd500";
      c.font = `600 ${0.03 * W}px system-ui`;
      c.textAlign = "center";
      c.fillText("WaschEngel", 0.5 * W, 0.2 * H);
      // console
      c.fillStyle = "#1b1c21";
      rr(c, 0.46, 0.38, 0.08, 0.38, 0.02);
      c.fill();
      c.fillStyle = "#444852";
      c.beginPath();
      c.arc(0.5 * W, 0.5 * H, 0.025 * W, 0, Math.PI * 2);
      c.fill();
      // seats
      for (const sx of [0.06, 0.56]) {
        c.fillStyle = "#2c2f36";
        rr(c, sx + 0.08, 0.33, 0.22, 0.07, 0.03); // headrest
        c.fill();
        const seat = c.createLinearGradient(0, 0.4 * H, 0, 0.73 * H);
        seat.addColorStop(0, "#3a3e47");
        seat.addColorStop(1, "#2a2d34");
        c.fillStyle = seat;
        rr(c, sx, 0.4, 0.38, 0.33, 0.06);
        c.fill();
        c.strokeStyle = "rgba(255,213,0,0.55)";
        c.lineWidth = Math.max(1, W * 0.004);
        c.setLineDash([W * 0.012, W * 0.008]);
        for (let k = 1; k < 5; k++) {
          c.beginPath();
          c.moveTo((sx + 0.06) * W, (0.4 + k * 0.066) * H);
          c.lineTo((sx + 0.32) * W, (0.4 + k * 0.066) * H);
          c.stroke();
        }
        c.setLineDash([]);
        c.strokeStyle = "rgba(0,0,0,0.35)";
        rr(c, sx, 0.4, 0.38, 0.33, 0.06);
        c.stroke();
      }
      // mats
      for (const mx of [0.08, 0.56]) {
        c.fillStyle = "#0f1013";
        rr(c, mx, 0.79, 0.36, 0.17, 0.03);
        c.fill();
        c.strokeStyle = "#ffd500";
        c.lineWidth = W * 0.006;
        rr(c, mx + 0.01, 0.79 + 0.01 / ASPECT * 0.75, 0.34, 0.15, 0.025);
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.06)";
        c.lineWidth = W * 0.01;
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.moveTo((mx + 0.05 + k * 0.065) * W, 0.82 * H);
          c.lineTo((mx + 0.05 + k * 0.065) * W, 0.93 * H);
          c.stroke();
        }
      }
    }

    function drawDirt() {
      const c = dirt.getContext("2d")!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, W, H);
      const rand = rng(42);
      REGIONS.forEach((rg, i) => {
        if (regionDone[i]) return;
        c.save();
        rr(c, rg.x, rg.y, rg.w, rg.h, rg.r);
        c.clip();
        c.fillStyle = "rgba(115,84,44,0.62)";
        c.fillRect(rg.x * W, rg.y * H, rg.w * W, rg.h * H);
        for (let k = 0; k < 14; k++) {
          const x = (rg.x + rand() * rg.w) * W;
          const y = (rg.y + rand() * rg.h) * H;
          const r = (0.03 + rand() * 0.06) * W;
          const g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
          const col = ["92,62,28", "70,48,22", "130,100,55", "50,38,20"][k % 4];
          g.addColorStop(0, `rgba(${col},0.95)`);
          g.addColorStop(1, `rgba(${col},0)`);
          c.fillStyle = g;
          c.beginPath();
          c.ellipse(x, y, r * (0.8 + rand() * 0.6), r * (0.6 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
          c.fill();
        }
        // crumbs
        c.fillStyle = "rgba(200,170,110,0.9)";
        for (let k = 0; k < 22; k++) {
          c.beginPath();
          c.arc((rg.x + rand() * rg.w) * W, (rg.y + rand() * rg.h) * H, W * (0.004 + rand() * 0.006), 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      });
      // erase already cleaned points (after resize)
      c.globalCompositeOperation = "destination-out";
      points.forEach((pts) => pts.forEach((p) => p.clean && eraseAt(c, p.x * W, p.y * H)));
      c.globalCompositeOperation = "source-over";
    }

    function eraseAt(c: CanvasRenderingContext2D, x: number, y: number) {
      const r = BRUSH * W;
      const g = c.createRadialGradient(x, y, r * 0.55, x, y, r);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      W = Math.floor(Math.min(r.width, r.height * ASPECT));
      H = Math.floor(W / ASPECT);
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      for (const cv of [canvas, base, dirt]) {
        cv.width = W * dpr;
        cv.height = H * dpr;
      }
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBase();
      drawDirt();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const sparkles: { x: number; y: number; life: number; s: number }[] = [];
    let pointer: { x: number; y: number } | null = null;
    let lastPt: { x: number; y: number } | null = null;

    const update = () => {
      const pcts = points.map((pts, i) => (regionDone[i] ? 1 : pts.filter((p) => p.clean).length / pts.length));
      let redraw = false;
      pcts.forEach((p, i) => {
        if (!regionDone[i] && p >= REGION_DONE) {
          regionDone[i] = true;
          points[i].forEach((pt) => (pt.clean = true));
          redraw = true;
          const rg = REGIONS[i];
          for (let k = 0; k < 14; k++) sparkles.push({ x: (rg.x + Math.random() * rg.w) * W, y: (rg.y + Math.random() * rg.h) * H, life: 1, s: 0.6 + Math.random() });
          if (navigator.vibrate) navigator.vibrate(30);
        }
      });
      if (redraw) drawDirt();
      const finalPcts = points.map((_, i) => (regionDone[i] ? 1 : pcts[i]));
      const { score, allClean } = interiorScore(finalPcts, timeLeftRef.current);
      if (score !== lastScore) {
        lastScore = score;
        cbRef.current.onScore(score);
      }
      setProgress(finalPcts.reduce((a, b) => a + b, 0) / finalPcts.length);
      if (allClean && !finished) {
        finished = true;
        setTimeout(() => cbRef.current.onEnd(score, "complete"), 700);
      }
    };

    const scrub = (x: number, y: number) => {
      const c = dirt.getContext("2d")!;
      c.globalCompositeOperation = "destination-out";
      const from = lastPt ?? { x, y };
      const dist = Math.hypot(x - from.x, y - from.y);
      const steps = Math.max(1, Math.ceil(dist / (BRUSH * W * 0.4)));
      const r2 = (BRUSH * W) ** 2;
      let changed = false;
      for (let s = 1; s <= steps; s++) {
        const px = from.x + ((x - from.x) * s) / steps;
        const py = from.y + ((y - from.y) * s) / steps;
        eraseAt(c, px, py);
        for (const pts of points)
          for (const p of pts)
            if (!p.clean && (p.x * W - px) ** 2 + (p.y * H - py) ** 2 <= r2 * 0.8) {
              p.clean = true;
              changed = true;
            }
      }
      c.globalCompositeOperation = "source-over";
      lastPt = { x, y };
      if (changed) update();
      if (Math.random() < 0.35) sparkles.push({ x: x + (Math.random() - 0.5) * BRUSH * W, y: y + (Math.random() - 0.5) * BRUSH * W, life: 1, s: 0.4 + Math.random() * 0.5 });
    };

    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      pointer = pos(e);
      lastPt = null;
      scrub(pointer.x, pointer.y);
    };
    const move = (e: PointerEvent) => {
      if (!pointer) return;
      e.preventDefault();
      const events = e.getCoalescedEvents?.() ?? [e];
      for (const ev of events.length ? events : [e]) {
        pointer = pos(ev);
        scrub(pointer.x, pointer.y);
      }
    };
    const up = () => {
      pointer = null;
      lastPt = null;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", up);

    let raf = 0;
    let lastT = performance.now();
    const frame = (now: number) => {
      const dt = (now - lastT) / 1000;
      lastT = now;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0, W, H);
      ctx.drawImage(dirt, 0, 0, W, H);
      // steering wheel stays on top (decoration)
      ctx.strokeStyle = "#0d0e11";
      ctx.lineWidth = W * 0.03;
      ctx.beginPath();
      ctx.arc(0.25 * W, 0.31 * H, 0.1 * W, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#0d0e11";
      ctx.beginPath();
      ctx.arc(0.25 * W, 0.31 * H, 0.035 * W, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd500";
      ctx.beginPath();
      ctx.arc(0.25 * W, 0.31 * H, 0.012 * W, 0, Math.PI * 2);
      ctx.fill();
      // done ticks
      REGIONS.forEach((rg, i) => {
        if (!regionDone[i]) return;
        const cx = (rg.x + rg.w - 0.05) * W;
        const cy = rg.y * H + 0.05 * W;
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(cx, cy, 0.035 * W, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = W * 0.008;
        ctx.beginPath();
        ctx.moveTo(cx - 0.015 * W, cy);
        ctx.lineTo(cx - 0.003 * W, cy + 0.012 * W);
        ctx.lineTo(cx + 0.018 * W, cy - 0.012 * W);
        ctx.stroke();
      });
      // sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.life -= dt * 1.6;
        if (s.life <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        const r = W * 0.025 * s.s * s.life;
        ctx.fillStyle = `rgba(255,255,255,${s.life})`;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - r);
        ctx.quadraticCurveTo(s.x, s.y, s.x + r, s.y);
        ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r);
        ctx.quadraticCurveTo(s.x, s.y, s.x - r, s.y);
        ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r);
        ctx.fill();
      }
      // sponge
      if (pointer) {
        const sw = BRUSH * W * 1.7;
        const sh = sw * 0.62;
        ctx.save();
        ctx.translate(pointer.x, pointer.y);
        ctx.rotate(-0.15);
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#ffcf1a";
        ctx.beginPath();
        ctx.roundRect(-sw / 2, -sh / 2, sw, sh, sh * 0.3);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#a87300";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#c98a00";
        for (const [a, b] of [[-0.25, -0.1], [0, 0.15], [0.25, -0.05], [-0.1, 0.2]]) {
          ctx.beginPath();
          ctx.arc(a * sw, b * sh, sw * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        for (const [a, b, r] of [[-0.3, -0.55, 0.1], [-0.05, -0.62, 0.13], [0.22, -0.55, 0.09]]) {
          ctx.beginPath();
          ctx.arc(a * sw, b * sh, r * sw, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    update();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", up);
    };
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div ref={wrapRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
        <canvas
          ref={canvasRef}
          data-testid="interior-canvas"
          className="rounded-2xl border-2 border-brand/70 shadow-[0_0_30px_rgba(255,213,0,0.15)]"
          style={{ touchAction: "none" }}
        />
      </div>
      <div className="mt-3 w-full max-w-sm">
        <ProgressBar value={progress} label={t.play.cleaned} />
      </div>
    </div>
  );
}
