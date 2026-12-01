"use client";
// Tiny reusable sound system. Every effect is synthesised with the Web Audio
// API (original sounds, no files to download, no licensing questions).
//
// - Audio is only created/resumed inside a user gesture (autoplay rules,
//   iOS Safari needs this), see unlockAudio() / SoundManager.
// - The ON/OFF choice is stored in localStorage and shared via subscribe().

export type SoundName =
  | "click"
  | "tick"
  | "go"
  | "collect"
  | "pop"
  | "golden"
  | "bad"
  | "wipe"
  | "sparkle"
  | "combo"
  | "complete"
  | "highscore"
  | "crash"
  | "flip"
  | "match"
  | "miss"
  | "select"
  | "place"
  | "wrong"
  | "solved"
  | "levelup"
  | "jackpot";

const STORAGE_KEY = "we-sound";
const VOLUME = 0.32;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled: boolean | null = null;
const listeners = new Set<() => void>();
const lastPlayed: Partial<Record<SoundName, number>> = {};

function readEnabled(): boolean {
  if (enabled === null) {
    try {
      enabled = localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return readEnabled();
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* private mode: keep it for this session only */
  }
  if (on) unlockAudio();
  if (master && ctx) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.02);
  listeners.forEach((l) => l());
}

export function subscribeSound(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Must be called from a user gesture (pointerdown/click/keydown). */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = readEnabled() ? VOLUME : 0;
      // gentle limiter so overlapping effects never get loud
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      master.connect(comp).connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.6);
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // iOS: playing a silent buffer inside the gesture fully unlocks output
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    }
    if (ctx.state !== "running") void ctx.resume();
  } catch {
    /* audio is optional */
  }
}

// ---------------------------------------------------------------- building blocks

function tone(
  freq: number,
  start: number,
  dur: number,
  { type = "sine", gain = 0.5, to, attack = 0.005 }: { type?: OscillatorType; gain?: number; to?: number; attack?: number } = {},
) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function hiss(start: number, dur: number, { freq = 2000, q = 1, gain = 0.3, type = "bandpass" as BiquadFilterType, sweepTo = 0 } = {}) {
  if (!ctx || !master || !noise) return;
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.03, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0, Math.random() * 0.3);
  src.stop(t0 + dur + 0.02);
}

const NOTE = (semi: number) => 523.25 * 2 ** (semi / 12); // C5 based

// ---------------------------------------------------------------- the sounds

const SOUNDS: Record<SoundName, (v: number) => void> = {
  levelup: (v) => {
    // rising "power up" sweep + chord, a step higher for each level
    const up = Math.max(0, Math.min(v, 3) - 1) * 2;
    hiss(0, 0.35, { freq: 800, q: 1.5, gain: 0.1, sweepTo: 5000 });
    [0, 4, 7, 12].forEach((s, i) => tone(NOTE(s + up), 0.05 + i * 0.07, 0.22, { type: "square", gain: 0.09 }));
    tone(NOTE(19 + up), 0.33, 0.45, { type: "triangle", gain: 0.3 });
    tone(NOTE(24 + up), 0.33, 0.45, { type: "sine", gain: 0.14 });
  },
  jackpot: () => {
    // winner fanfare with coin sparkles
    const seq = [0, 4, 7, 12, 7, 12, 16, 19, 24];
    seq.forEach((s, i) => tone(NOTE(s), i * 0.09, 0.22, { type: "triangle", gain: 0.3 }));
    [0, 7, 12, 16].forEach((s) => tone(NOTE(s), 0.85, 0.9, { type: "triangle", gain: 0.14 }));
    for (let k = 0; k < 8; k++) tone(NOTE(28 + (k % 4) * 3), 0.9 + k * 0.07, 0.12, { type: "sine", gain: 0.07 });
  },
  click: () => {
    tone(1100, 0, 0.05, { type: "triangle", gain: 0.25, to: 700 });
  },
  tick: () => {
    tone(NOTE(0), 0, 0.14, { type: "triangle", gain: 0.45 });
    tone(NOTE(12), 0, 0.08, { type: "sine", gain: 0.12 });
  },
  go: () => {
    tone(NOTE(7), 0, 0.12, { type: "triangle", gain: 0.4 });
    tone(NOTE(12), 0.09, 0.3, { type: "triangle", gain: 0.45 });
    tone(NOTE(19), 0.09, 0.3, { type: "sine", gain: 0.18 });
  },
  collect: (v) => {
    // bright "bloop" that rises a little with every item
    const base = 700 + Math.min(v, 12) * 25;
    tone(base, 0, 0.12, { type: "sine", gain: 0.45, to: base * 1.9 });
    tone(base * 2, 0.05, 0.08, { type: "triangle", gain: 0.12 });
  },
  pop: (v) => {
    const p = 1 + Math.min(v, 8) * 0.06;
    tone(380 * p, 0, 0.07, { type: "sine", gain: 0.55, to: 1300 * p });
    hiss(0, 0.05, { freq: 3500, q: 0.8, gain: 0.18 });
  },
  golden: () => {
    tone(NOTE(12), 0, 0.12, { type: "triangle", gain: 0.35 });
    tone(NOTE(16), 0.06, 0.12, { type: "triangle", gain: 0.35 });
    tone(NOTE(19), 0.12, 0.22, { type: "triangle", gain: 0.35 });
    tone(NOTE(24), 0.12, 0.3, { type: "sine", gain: 0.12 });
  },
  bad: () => {
    tone(220, 0, 0.22, { type: "square", gain: 0.12, to: 120 });
    hiss(0, 0.12, { freq: 400, q: 0.7, gain: 0.15, type: "lowpass" });
  },
  wipe: () => {
    // soft squeaky sponge swish
    const f = 900 + Math.random() * 700;
    hiss(0, 0.16, { freq: f, q: 2.5, gain: 0.16, sweepTo: f * 1.6 });
  },
  sparkle: () => {
    [24, 28, 31, 36].forEach((s, i) => tone(NOTE(s), i * 0.05, 0.18, { type: "sine", gain: 0.16 }));
  },
  combo: (v) => {
    const up = Math.min(v, 6);
    tone(NOTE(7 + up), 0, 0.1, { type: "triangle", gain: 0.3 });
    tone(NOTE(12 + up), 0.07, 0.16, { type: "triangle", gain: 0.3 });
  },
  complete: () => {
    [0, 4, 7, 12].forEach((s, i) => tone(NOTE(s), i * 0.1, 0.28, { type: "triangle", gain: 0.32 }));
    tone(NOTE(16), 0.4, 0.5, { type: "sine", gain: 0.16 });
  },
  highscore: () => {
    const seq = [0, 4, 7, 12, 7, 12, 16, 19];
    seq.forEach((s, i) => tone(NOTE(s), i * 0.08, 0.2, { type: "triangle", gain: 0.28 }));
    tone(NOTE(24), 0.66, 0.6, { type: "sine", gain: 0.2 });
    [0.7, 0.8, 0.9].forEach((t, i) => tone(NOTE(28 + i * 3), t, 0.15, { type: "sine", gain: 0.08 }));
  },
  crash: () => {
    tone(330, 0, 0.35, { type: "triangle", gain: 0.3, to: 110 });
    hiss(0, 0.25, { freq: 600, q: 0.6, gain: 0.12, type: "lowpass", sweepTo: 150 });
  },
  flip: () => {
    // light card "whoosh" + soft tick
    hiss(0, 0.07, { freq: 2600, q: 1.2, gain: 0.1, sweepTo: 4200 });
    tone(880, 0, 0.06, { type: "triangle", gain: 0.16, to: 1100 });
  },
  match: () => {
    tone(NOTE(7), 0, 0.12, { type: "triangle", gain: 0.3 });
    tone(NOTE(12), 0.08, 0.14, { type: "triangle", gain: 0.3 });
    tone(NOTE(16), 0.16, 0.24, { type: "sine", gain: 0.22 });
    tone(NOTE(28), 0.18, 0.12, { type: "sine", gain: 0.06 });
  },
  miss: () => {
    // gentle "nope": two soft falling notes
    tone(NOTE(-3), 0, 0.14, { type: "sine", gain: 0.22 });
    tone(NOTE(-7), 0.11, 0.2, { type: "sine", gain: 0.2 });
  },
  select: () => {
    tone(1320, 0, 0.04, { type: "sine", gain: 0.12 });
  },
  place: (v) => {
    // pentatonic pluck, pitch follows the digit
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    tone(NOTE(steps[Math.max(0, Math.min(8, v - 1))]), 0, 0.16, { type: "triangle", gain: 0.26 });
  },
  wrong: () => {
    tone(300, 0, 0.16, { type: "sine", gain: 0.22, to: 220 });
  },
  solved: () => {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(NOTE(s), i * 0.07, 0.3, { type: "triangle", gain: 0.24 }));
    [0.55, 0.65, 0.75].forEach((t, i) => tone(NOTE(28 + i * 4), t, 0.2, { type: "sine", gain: 0.08 }));
  },
};

/** Minimum gap between two plays of the same sound (keeps it pleasant). */
const MIN_GAP: Partial<Record<SoundName, number>> = { wipe: 110, click: 40, pop: 25, collect: 40, select: 30, flip: 30 };

export function playSound(name: SoundName, variant = 0) {
  if (typeof window === "undefined" || !readEnabled() || !ctx) return;
  if (ctx.state !== "running") {
    void ctx.resume().catch(() => {});
    return;
  }
  const now = performance.now();
  const gap = MIN_GAP[name] ?? 0;
  if (gap && now - (lastPlayed[name] ?? 0) < gap) return;
  lastPlayed[name] = now;
  try {
    SOUNDS[name](variant);
  } catch {
    /* never let audio break a game */
  }
}
