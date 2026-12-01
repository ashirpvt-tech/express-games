"use client";
import { useEffect, useRef, useState } from "react";
import type { GameProps } from "@/components/GameScreen";
import { ProgressBar } from "@/components/Hud";
import { INTERIOR_POINTS } from "@/lib/games";
import { playSound } from "@/lib/client/sound";
import { fill, getT, useI18n } from "@/i18n";
import { interiorScore, REGION_DONE } from "./interiorScoring";

// Interior Cleaning Challenge: drag the sponge over the dirty dashboard,
// seats, console and floor to reveal the clean, shiny surfaces underneath.
//
// Rendering: an offscreen "clean" canvas (the car interior artwork), an
// offscreen "dirt" canvas that the sponge erases, and a live canvas on top
// with foam, water droplets, sparkles and the sponge.

interface Region { id: string; x: number; y: number; w: number; h: number; r: number }
const ASPECT = 3 / 4; // width / height
// Five areas, same as before, so the scoring (and the database limits) stay unchanged.
const REGIONS: Region[] = [
  { id: "dashboard", x: 0.03, y: 0.125, w: 0.94, h: 0.235, r: 0.05 },
  { id: "driverSeat", x: 0.04, y: 0.37, w: 0.37, h: 0.37, r: 0.07 },
  { id: "passengerSeat", x: 0.59, y: 0.37, w: 0.37, h: 0.37, r: 0.07 },
  { id: "console", x: 0.43, y: 0.39, w: 0.14, h: 0.37, r: 0.04 },
  { id: "floor", x: 0.03, y: 0.775, w: 0.94, h: 0.2, r: 0.04 },
];
const BRUSH = 0.075; // sponge radius relative to width (Level 1)
/** Sponge size per level: it shrinks as the player levels up. */
const LEVEL_BRUSH = { 1: 1, 2: 0.84, 3: 0.7 } as const;
const MAX_PARTICLES = 140;

// Small seeded random generator so the dirt survives resizes unchanged.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

type Particle = { kind: "foam" | "drop" | "sparkle"; x: number; y: number; vx: number; vy: number; life: number; decay: number; s: number };
type Label = { x: number; y: number; text: string; life: number };

export function InteriorCleanGame({ onScore, onEnd, timeLeft, level }: GameProps) {
  const { t } = useI18n();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const [areas, setAreas] = useState<number[]>(() => REGIONS.map(() => 0));
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;
  const levelRef = useRef(level);
  levelRef.current = level;
  const cbRef = useRef({ onScore, onEnd });
  cbRef.current = { onScore, onEnd };

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const base = document.createElement("canvas");
    const dirt = document.createElement("canvas");
    const seed = 1 + Math.floor(Math.random() * 100000);
    const FONT = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    let W = 300;
    let H = 400;
    let dpr = 1;

    // Sample points per region (normalised); cleaned flags survive resizes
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
    const shineStart = REGIONS.map(() => -1);
    let finished = false;
    let lastScore = -1;

    const X = (v: number) => v * W;
    const Y = (v: number) => v * H;
    const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.roundRect(X(x), Y(y), X(w), Y(h), X(r));
    };
    const lin = (c: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][], x0 = 0, x1 = 0) => {
      const g = c.createLinearGradient(X(x0), Y(y0), X(x1), Y(y1));
      stops.forEach(([o, col]) => g.addColorStop(o, col));
      return g;
    };
    const circle = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
      c.beginPath();
      c.arc(X(x), Y(y), X(r), 0, Math.PI * 2);
    };

    // ------------------------------------------------------------ clean artwork
    function drawBase() {
      const c = base.getContext("2d")!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // cabin
      c.fillStyle = lin(c, 0, 1, [[0, "#1c2029"], [0.5, "#14171d"], [1, "#0c0d11"]]);
      c.fillRect(0, 0, W, H);

      // windshield with the car wash outside
      c.save();
      c.beginPath();
      c.moveTo(X(0.08), 0);
      c.lineTo(X(0.92), 0);
      c.lineTo(X(0.99), Y(0.14));
      c.lineTo(X(0.01), Y(0.14));
      c.closePath();
      c.clip();
      c.fillStyle = lin(c, 0, 0.14, [[0, "#38a7f5"], [1, "#bfeaff"]]);
      c.fillRect(0, 0, W, Y(0.14));
      // spinning wash brushes
      for (const [bx, col] of [[0.1, "#22d3ee"], [0.86, "#ffd500"]] as const) {
        c.fillStyle = col;
        rr(c, bx, -0.02, 0.08, 0.17, 0.03);
        c.fill();
        c.strokeStyle = "rgba(255,255,255,0.5)";
        c.lineWidth = X(0.006);
        for (let k = 0; k < 6; k++) {
          c.beginPath();
          c.moveTo(X(bx), Y(k * 0.026));
          c.lineTo(X(bx + 0.08), Y(k * 0.026 + 0.015));
          c.stroke();
        }
      }
      // foam on the glass
      c.fillStyle = "rgba(255,255,255,0.92)";
      const fr = rng(7);
      for (let k = 0; k < 26; k++) {
        const fx = 0.02 + fr() * 0.96;
        circle(c, fx, 0.13 - fr() * 0.035, 0.012 + fr() * 0.03);
        c.fill();
      }
      c.fillStyle = "rgba(255,255,255,0.55)";
      for (let k = 0; k < 18; k++) {
        circle(c, 0.15 + fr() * 0.7, 0.02 + fr() * 0.08, 0.004 + fr() * 0.006);
        c.fill();
      }
      c.restore();
      // rear-view mirror
      c.fillStyle = "#111318";
      rr(c, 0.42, 0.005, 0.16, 0.045, 0.02);
      c.fill();
      c.fillStyle = lin(c, 0.01, 0.045, [[0, "#6b7a8f"], [1, "#2c3440"]]);
      rr(c, 0.43, 0.012, 0.14, 0.03, 0.015);
      c.fill();
      // A-pillars
      c.fillStyle = "#0b0c10";
      for (const side of [0, 1]) {
        c.beginPath();
        if (side === 0) {
          c.moveTo(0, 0);
          c.lineTo(X(0.08), 0);
          c.lineTo(X(0.01), Y(0.14));
          c.lineTo(0, Y(0.14));
        } else {
          c.moveTo(W, 0);
          c.lineTo(X(0.92), 0);
          c.lineTo(X(0.99), Y(0.14));
          c.lineTo(W, Y(0.14));
        }
        c.closePath();
        c.fill();
      }

      // ---- dashboard
      c.fillStyle = lin(c, 0.12, 0.36, [[0, "#3d4350"], [0.35, "#2b3039"], [1, "#1d2027"]]);
      rr(c, 0.03, 0.125, 0.94, 0.235, 0.05);
      c.fill();
      // top gloss
      c.fillStyle = "rgba(255,255,255,0.07)";
      rr(c, 0.05, 0.13, 0.9, 0.025, 0.02);
      c.fill();
      // ambient light strip
      c.save();
      c.shadowColor = "#ffd500";
      c.shadowBlur = X(0.03);
      c.fillStyle = "#ffd500";
      rr(c, 0.62, 0.3, 0.32, 0.008, 0.004);
      c.fill();
      rr(c, 0.05, 0.335, 0.12, 0.006, 0.003);
      c.fill();
      c.restore();
      // instrument cluster
      c.fillStyle = "#0c0e12";
      rr(c, 0.1, 0.155, 0.32, 0.105, 0.03);
      c.fill();
      for (const [gx, val] of [[0.18, 0.7], [0.34, 0.45]] as const) {
        circle(c, gx, 0.205, 0.05);
        c.fillStyle = "#151922";
        c.fill();
        c.strokeStyle = "rgba(255,255,255,0.15)";
        c.lineWidth = X(0.006);
        c.beginPath();
        c.arc(X(gx), Y(0.205), X(0.04), Math.PI * 0.75, Math.PI * 2.25);
        c.stroke();
        c.strokeStyle = "#22d3ee";
        c.beginPath();
        c.arc(X(gx), Y(0.205), X(0.04), Math.PI * 0.75, Math.PI * (0.75 + 1.5 * val));
        c.stroke();
        const a = Math.PI * (0.75 + 1.5 * val);
        c.strokeStyle = "#ffd500";
        c.lineWidth = X(0.005);
        c.beginPath();
        c.moveTo(X(gx), Y(0.205));
        c.lineTo(X(gx) + Math.cos(a) * X(0.035), Y(0.205) + Math.sin(a) * X(0.035));
        c.stroke();
      }
      // centre touch screen
      c.fillStyle = "#07090c";
      rr(c, 0.45, 0.145, 0.22, 0.105, 0.02);
      c.fill();
      c.fillStyle = lin(c, 0.15, 0.245, [[0, "#0b3a5c"], [1, "#0e5f7a"]], 0.46, 0.66);
      rr(c, 0.46, 0.152, 0.2, 0.091, 0.014);
      c.fill();
      c.strokeStyle = "rgba(34,211,238,0.55)";
      c.lineWidth = X(0.006);
      c.beginPath();
      c.moveTo(X(0.48), Y(0.23));
      c.bezierCurveTo(X(0.52), Y(0.2), X(0.56), Y(0.235), X(0.6), Y(0.19));
      c.lineTo(X(0.64), Y(0.175));
      c.stroke();
      c.fillStyle = "#ffd500";
      circle(c, 0.6, 0.19, 0.01);
      c.fill();
      c.font = `700 ${X(0.028)}px system-ui, sans-serif`;
      c.textAlign = "left";
      c.fillText("WaschEngel", X(0.475), Y(0.178));
      // vents
      const vent = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = "#101216";
        rr(c, x, y, w, h, 0.012);
        c.fill();
        c.strokeStyle = "#4a505c";
        c.lineWidth = X(0.005);
        for (let k = 1; k < 4; k++) {
          c.beginPath();
          c.moveTo(X(x + 0.008), Y(y + (h * k) / 4));
          c.lineTo(X(x + w - 0.008), Y(y + (h * k) / 4));
          c.stroke();
        }
      };
      vent(0.47, 0.265, 0.08, 0.038);
      vent(0.57, 0.265, 0.08, 0.038);
      vent(0.04, 0.17, 0.05, 0.06);
      vent(0.91, 0.17, 0.05, 0.06);
      // passenger trim + glovebox
      c.fillStyle = lin(c, 0.17, 0.24, [[0, "#ffe45c"], [0.5, "#ffd500"], [1, "#c99700"]]);
      rr(c, 0.7, 0.18, 0.2, 0.04, 0.015);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.35)";
      rr(c, 0.71, 0.184, 0.18, 0.01, 0.005);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.45)";
      c.lineWidth = X(0.005);
      rr(c, 0.69, 0.245, 0.24, 0.07, 0.02);
      c.stroke();
      c.fillStyle = "#5b6170";
      rr(c, 0.78, 0.27, 0.06, 0.012, 0.006);
      c.fill();
      // hazard button
      c.fillStyle = "#c0262d";
      circle(c, 0.56, 0.323, 0.012);
      c.fill();

      // ---- steering wheel
      const wx = 0.26;
      const wy = 0.262;
      c.save();
      c.shadowColor = "rgba(0,0,0,0.6)";
      c.shadowBlur = X(0.03);
      c.strokeStyle = "#16181d";
      c.lineWidth = X(0.034);
      circle(c, wx, wy, 0.115);
      c.stroke();
      c.restore();
      c.strokeStyle = "rgba(255,255,255,0.18)";
      c.lineWidth = X(0.006);
      c.beginPath();
      c.arc(X(wx), Y(wy), X(0.124), Math.PI * 1.1, Math.PI * 1.6);
      c.stroke();
      c.strokeStyle = "#ffd500";
      c.lineWidth = X(0.006);
      c.beginPath();
      c.arc(X(wx), Y(wy), X(0.115), Math.PI * 1.45, Math.PI * 1.55);
      c.stroke();
      c.fillStyle = "#1d2026";
      for (const ang of [Math.PI * 0.08, Math.PI * 0.92, Math.PI * 0.5]) {
        c.save();
        c.translate(X(wx), Y(wy));
        c.rotate(ang);
        c.fillRect(0, -X(0.014), X(0.1), X(0.028));
        c.restore();
      }
      circle(c, wx, wy, 0.042);
      c.fillStyle = lin(c, wy - 0.04, wy + 0.04, [[0, "#3a3f4a"], [1, "#16181d"]]);
      c.fill();
      c.fillStyle = "#ffd500";
      c.font = `800 ${X(0.034)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("W", X(wx), Y(wy) + 1);
      c.textBaseline = "alphabetic";

      // ---- seats
      for (const sx of [0.04, 0.59]) {
        // shadow
        c.fillStyle = "rgba(0,0,0,0.35)";
        rr(c, sx + 0.01, 0.385, 0.37, 0.36, 0.07);
        c.fill();
        // headrest
        c.fillStyle = lin(c, 0.37, 0.41, [[0, "#f4ecdf"], [1, "#d5c6ae"]]);
        rr(c, sx + 0.1, 0.372, 0.17, 0.04, 0.03);
        c.fill();
        // side bolsters
        c.fillStyle = lin(c, 0.41, 0.74, [[0, "#30333b"], [1, "#1c1e23"]]);
        rr(c, sx, 0.415, 0.37, 0.32, 0.07);
        c.fill();
        // backrest insert
        c.fillStyle = lin(c, 0.42, 0.58, [[0, "#f6efe3"], [1, "#e0d3bd"]]);
        rr(c, sx + 0.055, 0.425, 0.26, 0.15, 0.04);
        c.fill();
        // cushion insert
        c.fillStyle = lin(c, 0.59, 0.72, [[0, "#ece2d1"], [1, "#d3c4aa"]]);
        rr(c, sx + 0.045, 0.59, 0.28, 0.13, 0.045);
        c.fill();
        // quilting
        c.save();
        rr(c, sx + 0.055, 0.425, 0.26, 0.15, 0.04);
        rr(c, sx + 0.045, 0.59, 0.28, 0.13, 0.045);
        c.clip();
        c.strokeStyle = "rgba(150,125,90,0.35)";
        c.lineWidth = X(0.004);
        for (let k = -6; k < 10; k++) {
          c.beginPath();
          c.moveTo(X(sx + k * 0.045), Y(0.42));
          c.lineTo(X(sx + k * 0.045 + 0.24), Y(0.74));
          c.moveTo(X(sx + k * 0.045 + 0.24), Y(0.42));
          c.lineTo(X(sx + k * 0.045), Y(0.74));
          c.stroke();
        }
        c.restore();
        // yellow stitching
        c.strokeStyle = "rgba(255,213,0,0.9)";
        c.lineWidth = X(0.004);
        c.setLineDash([X(0.012), X(0.008)]);
        rr(c, sx + 0.065, 0.433, 0.24, 0.134, 0.032);
        c.stroke();
        rr(c, sx + 0.055, 0.598, 0.26, 0.114, 0.036);
        c.stroke();
        c.setLineDash([]);
        // gloss
        c.fillStyle = "rgba(255,255,255,0.35)";
        rr(c, sx + 0.08, 0.433, 0.08, 0.012, 0.006);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.18)";
        rr(c, sx + 0.07, 0.6, 0.1, 0.01, 0.005);
        c.fill();
      }

      // ---- centre console
      c.fillStyle = lin(c, 0.39, 0.76, [[0, "#2c3038"], [1, "#16181d"]]);
      rr(c, 0.43, 0.39, 0.14, 0.37, 0.04);
      c.fill();
      c.fillStyle = "#0e0f13";
      rr(c, 0.445, 0.41, 0.11, 0.1, 0.02);
      c.fill();
      // gear selector
      circle(c, 0.5, 0.46, 0.035);
      c.fillStyle = lin(c, 0.43, 0.49, [[0, "#e7ecf2"], [1, "#8b939f"]]);
      c.fill();
      c.strokeStyle = "#ffd500";
      c.lineWidth = X(0.005);
      c.stroke();
      // cupholders
      for (const cy of [0.55, 0.615]) {
        circle(c, 0.5, cy, 0.03);
        c.fillStyle = "#08090b";
        c.fill();
        c.strokeStyle = "#4a505c";
        c.lineWidth = X(0.004);
        c.stroke();
      }
      // armrest
      c.fillStyle = lin(c, 0.66, 0.75, [[0, "#f1e8da"], [1, "#d3c4aa"]]);
      rr(c, 0.44, 0.665, 0.12, 0.085, 0.03);
      c.fill();
      c.strokeStyle = "rgba(255,213,0,0.9)";
      c.setLineDash([X(0.01), X(0.007)]);
      rr(c, 0.45, 0.673, 0.1, 0.069, 0.022);
      c.stroke();
      c.setLineDash([]);

      // ---- floor
      c.fillStyle = lin(c, 0.775, 0.975, [[0, "#2b2e35"], [1, "#1b1d22"]]);
      rr(c, 0.03, 0.775, 0.94, 0.2, 0.04);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.035)";
      c.lineWidth = 1;
      for (let k = 0; k < 40; k++) {
        c.beginPath();
        c.moveTo(X(0.03 + k * 0.024), Y(0.78));
        c.lineTo(X(0.03 + k * 0.024), Y(0.97));
        c.stroke();
      }
      for (const mx of [0.07, 0.59]) {
        c.fillStyle = "#0d0e11";
        rr(c, mx, 0.795, 0.34, 0.16, 0.03);
        c.fill();
        c.strokeStyle = "#ffd500";
        c.lineWidth = X(0.007);
        rr(c, mx + 0.012, 0.804, 0.316, 0.142, 0.025);
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.07)";
        c.lineWidth = X(0.012);
        for (let k = 0; k < 6; k++) {
          c.beginPath();
          c.moveTo(X(mx + 0.045 + k * 0.05), Y(0.825));
          c.lineTo(X(mx + 0.045 + k * 0.05), Y(0.93));
          c.stroke();
        }
        c.fillStyle = "#ffd500";
        c.font = `700 ${X(0.024)}px system-ui, sans-serif`;
        c.textAlign = "center";
        c.fillText("WaschEngel", X(mx + 0.17), Y(0.945));
      }
      // pedals
      c.fillStyle = lin(c, 0.79, 0.84, [[0, "#c9d0d8"], [1, "#7d8692"]]);
      rr(c, 0.17, 0.79, 0.07, 0.045, 0.012);
      c.fill();
      rr(c, 0.28, 0.785, 0.045, 0.055, 0.012);
      c.fill();
    }

    // ------------------------------------------------------------ dirt layer
    function blob(c: CanvasRenderingContext2D, rand: () => number, x: number, y: number, r: number, col: string, splats = 8) {
      c.fillStyle = col;
      for (let k = 0; k < 7; k++) {
        const a = rand() * Math.PI * 2;
        const d = rand() * r * 0.6;
        c.beginPath();
        c.ellipse(X(x) + Math.cos(a) * X(d), Y(y) + Math.sin(a) * X(d), X(r * (0.45 + rand() * 0.4)), X(r * (0.35 + rand() * 0.35)), rand() * Math.PI, 0, Math.PI * 2);
        c.fill();
      }
      for (let k = 0; k < splats; k++) {
        const a = rand() * Math.PI * 2;
        const d = r * (1 + rand() * 0.9);
        c.beginPath();
        c.arc(X(x) + Math.cos(a) * X(d), Y(y) + Math.sin(a) * X(d), X(0.003 + rand() * 0.008), 0, Math.PI * 2);
        c.fill();
      }
    }

    function footprint(c: CanvasRenderingContext2D, x: number, y: number, rot: number) {
      c.save();
      c.translate(X(x), Y(y));
      c.rotate(rot);
      c.fillStyle = "rgba(74,50,24,0.82)";
      c.beginPath();
      c.ellipse(0, -X(0.022), X(0.024), X(0.036), 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(0, X(0.035), X(0.019), X(0.02), 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(40,26,10,0.6)";
      c.lineWidth = X(0.004);
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(-X(0.016), -X(0.022) + k * X(0.012));
        c.lineTo(X(0.016), -X(0.022) + k * X(0.012));
        c.stroke();
      }
      c.restore();
    }

    function leaf(c: CanvasRenderingContext2D, x: number, y: number, rot: number, col: string) {
      c.save();
      c.translate(X(x), Y(y));
      c.rotate(rot);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-X(0.03), 0);
      c.quadraticCurveTo(0, -X(0.022), X(0.03), 0);
      c.quadraticCurveTo(0, X(0.022), -X(0.03), 0);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-X(0.03), 0);
      c.lineTo(X(0.03), 0);
      c.stroke();
      c.restore();
    }

    function drawDirt() {
      const c = dirt.getContext("2d")!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, W, H);
      const rand = rng(seed);
      REGIONS.forEach((rg, i) => {
        if (regionDone[i]) return;
        c.save();
        rr(c, rg.x, rg.y, rg.w, rg.h, rg.r);
        c.clip();
        // dull dust film over everything
        c.fillStyle = rg.id === "dashboard" ? "rgba(168,156,136,0.5)" : rg.id === "floor" ? "rgba(120,92,58,0.55)" : "rgba(140,112,74,0.48)";
        c.fillRect(X(rg.x), Y(rg.y), X(rg.w), Y(rg.h));
        // grainy texture
        for (let k = 0; k < 320 * rg.w * rg.h * 6; k++) {
          c.fillStyle = rand() < 0.5 ? "rgba(80,60,35,0.35)" : "rgba(220,205,180,0.28)";
          c.fillRect(X(rg.x + rand() * rg.w), Y(rg.y + rand() * rg.h), 1.6, 1.6);
        }
        const rx = () => rg.x + 0.04 + rand() * (rg.w - 0.08);
        const ry = () => rg.y + 0.03 + rand() * (rg.h - 0.06);
        if (rg.id === "dashboard") {
          // fingerprints on the screen, dust streaks, a few splashes
          for (let k = 0; k < 5; k++) {
            const fx = 0.47 + rand() * 0.17;
            const fy = 0.165 + rand() * 0.07;
            c.strokeStyle = "rgba(200,200,190,0.45)";
            c.lineWidth = 1;
            for (let r = 1; r < 5; r++) {
              c.beginPath();
              c.ellipse(X(fx), Y(fy), X(0.004 * r), X(0.0055 * r), 0.4, 0, Math.PI * 2);
              c.stroke();
            }
          }
          for (let k = 0; k < 6; k++) blob(c, rand, rx(), ry(), 0.025 + rand() * 0.02, "rgba(98,70,36,0.75)", 6);
          c.strokeStyle = "rgba(210,200,180,0.35)";
          c.lineWidth = X(0.01);
          for (let k = 0; k < 5; k++) {
            c.beginPath();
            const sx = rx();
            const sy = ry();
            c.moveTo(X(sx), Y(sy));
            c.quadraticCurveTo(X(sx + 0.06), Y(sy - 0.02), X(sx + 0.14), Y(sy + 0.01));
            c.stroke();
          }
        } else if (rg.id === "floor") {
          for (let k = 0; k < 7; k++) blob(c, rand, rx(), ry(), 0.03 + rand() * 0.025, "rgba(84,58,28,0.85)", 10);
          footprint(c, 0.2, 0.86, -0.25);
          footprint(c, 0.3, 0.9, 0.2);
          footprint(c, 0.72, 0.87, 0.3);
          footprint(c, 0.82, 0.9, -0.15);
          for (let k = 0; k < 6; k++) leaf(c, rx(), ry(), rand() * 6, ["#7c8a2a", "#a0662a", "#6b4a1f"][k % 3]);
          c.fillStyle = "rgba(220,195,140,0.9)";
          for (let k = 0; k < 60; k++) {
            c.beginPath();
            c.arc(X(rx()), Y(ry()), X(0.002 + rand() * 0.003), 0, Math.PI * 2);
            c.fill();
          }
        } else if (rg.id === "console") {
          // coffee rings + sticky spill
          for (const cy of [0.55, 0.615]) {
            c.strokeStyle = "rgba(92,56,22,0.85)";
            c.lineWidth = X(0.008);
            c.beginPath();
            c.arc(X(0.5 + (rand() - 0.5) * 0.02), Y(cy), X(0.034), 0, Math.PI * 2);
            c.stroke();
          }
          blob(c, rand, 0.5, 0.7, 0.04, "rgba(120,80,30,0.7)", 6);
          blob(c, rand, 0.49, 0.44, 0.03, "rgba(84,58,28,0.75)", 4);
        } else {
          // seats: mud, coffee spill, crumbs
          for (let k = 0; k < 4; k++) blob(c, rand, rx(), ry(), 0.03 + rand() * 0.03, "rgba(88,60,30,0.82)", 9);
          blob(c, rand, rg.x + rg.w * (0.3 + rand() * 0.4), rg.y + rg.h * 0.68, 0.05, "rgba(140,92,40,0.55)", 4);
          c.fillStyle = "rgba(225,195,135,0.95)";
          for (let k = 0; k < 35; k++) {
            c.beginPath();
            c.arc(X(rx()), Y(ry()), X(0.003 + rand() * 0.005), 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();
      });
      // erase already cleaned spots (after a resize)
      c.globalCompositeOperation = "destination-out";
      points.forEach((pts) => pts.forEach((p) => p.clean && eraseAt(c, p.x * W, p.y * H)));
      c.globalCompositeOperation = "source-over";
    }

    function eraseAt(c: CanvasRenderingContext2D, x: number, y: number, r = BRUSH * W) {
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
      const nW = Math.floor(Math.min(r.width, r.height * ASPECT));
      if (nW <= 0 || nW === W) return;
      W = nW;
      H = Math.floor(W / ASPECT);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const cv of [canvas, base, dirt]) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBase();
      drawDirt();
    };
    W = 0;
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const particles: Particle[] = [];
    const labels: Label[] = [];
    const add = (p: Particle) => {
      if (particles.length < MAX_PARTICLES) particles.push(p);
    };
    let pointer: { x: number; y: number } | null = null;
    let lastPt: { x: number; y: number } | null = null;
    let spongeAngle = -0.15;
    let touched = false;

    const update = () => {
      const pcts = points.map((pts, i) => (regionDone[i] ? 1 : pts.filter((p) => p.clean).length / pts.length));
      let redraw = false;
      pcts.forEach((p, i) => {
        if (!regionDone[i] && p >= REGION_DONE) {
          regionDone[i] = true;
          points[i].forEach((pt) => (pt.clean = true));
          redraw = true;
          shineStart[i] = performance.now();
          const rg = REGIONS[i];
          for (let k = 0; k < 22; k++)
            particles.push({
              kind: "sparkle",
              x: (rg.x + Math.random() * rg.w) * W,
              y: (rg.y + Math.random() * rg.h) * H,
              vx: 0,
              vy: -0.2,
              life: 1 + Math.random() * 0.4,
              decay: 0.9,
              s: 0.7 + Math.random(),
            });
          labels.push({ x: (rg.x + rg.w / 2) * W, y: (rg.y + rg.h / 2) * H, text: fill(getT().play.areaClean, { n: INTERIOR_POINTS.regionCleanBonus }), life: 1 });
          playSound("sparkle");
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
      setAreas(finalPcts);
      if (allClean && !finished) {
        finished = true;
        setTimeout(() => cbRef.current.onEnd(score, "complete"), 900);
      }
    };

    const scrub = (x: number, y: number) => {
      const c = dirt.getContext("2d")!;
      c.globalCompositeOperation = "destination-out";
      const from = lastPt ?? { x, y };
      const dist = Math.hypot(x - from.x, y - from.y);
      if (dist > 2) spongeAngle = spongeAngle * 0.8 + Math.max(-0.5, Math.min(0.5, (x - from.x) / 40)) * 0.2;
      const brush = BRUSH * LEVEL_BRUSH[levelRef.current] * W;
      const steps = Math.max(1, Math.ceil(dist / (brush * 0.4)));
      const r2 = brush ** 2;
      let changed = 0;
      for (let s = 1; s <= steps; s++) {
        const px = from.x + ((x - from.x) * s) / steps;
        const py = from.y + ((y - from.y) * s) / steps;
        eraseAt(c, px, py, brush);
        for (const pts of points)
          for (const p of pts)
            if (!p.clean && (p.x * W - px) ** 2 + (p.y * H - py) ** 2 <= r2 * 0.8) {
              p.clean = true;
              changed++;
            }
      }
      c.globalCompositeOperation = "source-over";
      lastPt = { x, y };
      // foam + water while scrubbing
      const moving = dist > 1.5;
      if (moving || !touched) {
        const n = changed ? 3 : 1;
        for (let k = 0; k < n; k++)
          add({
            kind: "foam",
            x: x + (Math.random() - 0.5) * BRUSH * W * 1.6,
            y: y + (Math.random() - 0.5) * BRUSH * W * 1.1,
            vx: (Math.random() - 0.5) * 0.3,
            vy: -0.25 - Math.random() * 0.3,
            life: 1,
            decay: 0.9 + Math.random() * 0.6,
            s: 0.35 + Math.random() * 0.75,
          });
        if (changed && Math.random() < 0.5)
          for (let k = 0; k < 3; k++) {
            const a = Math.random() * Math.PI * 2;
            add({ kind: "drop", x, y, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2 - 1.5, life: 1, decay: 1.8, s: 0.6 + Math.random() * 0.6 });
          }
      }
      touched = true;
      if (changed) {
        playSound("wipe");
        update();
      }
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
      const events = e.getCoalescedEvents?.() ?? [];
      for (const ev of events.length ? events : [e]) {
        pointer = pos(ev);
        scrub(pointer.x, pointer.y);
      }
    };
    const up = () => {
      pointer = null;
      lastPt = null;
    };
    // iOS Safari: stop the page from scrolling/zooming under the finger
    const stopTouch = (e: TouchEvent) => e.preventDefault();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("touchstart", stopTouch, { passive: false });
    canvas.addEventListener("touchmove", stopTouch, { passive: false });

    // ------------------------------------------------------------ live frame
    let raf = 0;
    let lastT = performance.now();
    const drawSponge = (x: number, y: number, now: number) => {
      const sw = BRUSH * LEVEL_BRUSH[levelRef.current] * W * 1.75;
      const sh = sw * 0.64;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spongeAngle + Math.sin(now / 80) * (pointer ? 0.05 : 0));
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      // green scrub layer + yellow sponge
      ctx.fillStyle = "#1f9d55";
      ctx.beginPath();
      ctx.roundRect(-sw / 2, sh * 0.12, sw, sh * 0.38, sh * 0.2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      const g = ctx.createLinearGradient(0, -sh / 2, 0, sh * 0.25);
      g.addColorStop(0, "#ffe873");
      g.addColorStop(1, "#ffbf00");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -sh / 2, sw, sh * 0.78, sh * 0.25);
      ctx.fill();
      ctx.strokeStyle = "#a87300";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(170,110,0,0.55)";
      for (const [a, b, r] of [[-0.3, -0.15, 0.05], [-0.05, 0.0, 0.04], [0.22, -0.2, 0.045], [0.32, 0.02, 0.03], [-0.15, -0.32, 0.03]]) {
        ctx.beginPath();
        ctx.arc(a * sw, b * sh, r * sw, 0, Math.PI * 2);
        ctx.fill();
      }
      // foam cap
      for (const [a, b, r] of [[-0.32, -0.55, 0.11], [-0.08, -0.64, 0.14], [0.18, -0.58, 0.12], [0.36, -0.5, 0.08]]) {
        ctx.beginPath();
        ctx.arc(a * sw, b * sh, r * sw, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.96)";
        ctx.fill();
        ctx.strokeStyle = "rgba(140,200,255,0.8)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0, W, H);
      ctx.drawImage(dirt, 0, 0, W, H);

      // shine sweep + check mark on finished areas
      REGIONS.forEach((rg, i) => {
        if (!regionDone[i]) return;
        const k = (now - shineStart[i]) / 900;
        if (k >= 0 && k <= 1) {
          ctx.save();
          rr(ctx, rg.x, rg.y, rg.w, rg.h, rg.r);
          ctx.clip();
          const sx = X(rg.x) + (X(rg.w) + X(0.4)) * k - X(0.2);
          const g = ctx.createLinearGradient(sx - X(0.12), 0, sx + X(0.12), 0);
          g.addColorStop(0, "rgba(255,255,255,0)");
          g.addColorStop(0.5, "rgba(255,255,255,0.55)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(X(rg.x), Y(rg.y), X(rg.w), Y(rg.h));
          ctx.restore();
        }
        const cx = (rg.x + rg.w) * W - 0.04 * W;
        const cy = rg.y * H + 0.04 * W;
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(cx, cy, 0.03 * W, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = W * 0.008;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 0.013 * W, cy);
        ctx.lineTo(cx - 0.003 * W, cy + 0.01 * W);
        ctx.lineTo(cx + 0.015 * W, cy - 0.01 * W);
        ctx.stroke();
      });

      // particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt * p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
        if (p.kind === "drop") p.vy += 0.25 * dt * 60;
        const a = Math.min(1, p.life);
        if (p.kind === "foam") {
          const r = W * 0.022 * p.s * (1.25 - a * 0.25);
          ctx.globalAlpha = a * 0.9;
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.strokeStyle = "rgba(120,200,255,0.9)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.25, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "drop") {
          ctx.globalAlpha = a;
          ctx.fillStyle = "#7dd3fc";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, W * 0.006 * p.s, W * 0.009 * p.s, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const r = W * 0.028 * p.s * Math.sin(Math.min(1, a) * Math.PI);
          ctx.globalAlpha = 1;
          ctx.fillStyle = i % 3 ? "#ffffff" : "#fff3a6";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - r);
          ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
          ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
          ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
          ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // floating "+50 Clean!" labels
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i];
        l.life -= dt * 0.8;
        if (l.life <= 0) {
          labels.splice(i, 1);
          continue;
        }
        const yy = l.y - (1 - l.life) * W * 0.12;
        ctx.globalAlpha = Math.min(1, l.life * 2);
        ctx.font = `800 ${W * 0.06}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = W * 0.014;
        ctx.strokeStyle = "rgba(0,0,0,0.7)";
        ctx.strokeText(l.text, l.x, yy);
        ctx.fillStyle = "#ffd500";
        ctx.fillText(l.text, l.x, yy);
      }
      ctx.globalAlpha = 1;

      if (pointer) drawSponge(pointer.x, pointer.y, now);
      else if (!touched) {
        // "drag me" hint: a sponge gliding back and forth
        const k = (Math.sin(now / 450) + 1) / 2;
        const hx = X(0.3 + k * 0.4);
        const hy = Y(0.55);
        ctx.globalAlpha = 0.95;
        drawSponge(hx, hy, now);
        ctx.globalAlpha = 1;
        ctx.font = `700 ${W * 0.05}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = W * 0.012;
        ctx.strokeStyle = "rgba(0,0,0,0.75)";
        ctx.strokeText(getT().play.dragToClean, X(0.5), Y(0.66));
        ctx.fillStyle = "#fff";
        ctx.fillText(getT().play.dragToClean, X(0.5), Y(0.66));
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
      canvas.removeEventListener("touchstart", stopTouch);
      canvas.removeEventListener("touchmove", stopTouch);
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
      <div className="mt-2 flex w-full max-w-sm flex-wrap justify-center gap-1.5" aria-hidden>
        {REGIONS.map((rg, i) => {
          const done = areas[i] >= REGION_DONE;
          return (
            <span
              key={rg.id}
              className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold leading-tight transition-colors ${
                done ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-200" : "border-white/15 bg-white/5 text-white/70"
              }`}
            >
              {done ? "✓" : `${Math.floor(areas[i] * 100)}%`} {t.play.areas[rg.id]}
            </span>
          );
        })}
      </div>
      <div className="mt-2 w-full max-w-sm">
        <ProgressBar value={progress} label={t.play.cleaned} />
      </div>
    </div>
  );
}
