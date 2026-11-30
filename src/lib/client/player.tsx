"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { PlayerCredentials } from "./api";

const KEY = "we-player-v1";

interface PlayerCtx {
  player: PlayerCredentials | null;
  ready: boolean;
  setPlayer: (p: PlayerCredentials | null) => void;
}

const Ctx = createContext<PlayerCtx>({ player: null, ready: false, setPlayer: () => {} });

function load(): PlayerCredentials | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p.playerId === "string" && typeof p.token === "string" && typeof p.displayName === "string" ? p : null;
  } catch {
    return null;
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [player, setState] = useState<PlayerCredentials | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  const setPlayer = useCallback((p: PlayerCredentials | null) => {
    setState(p);
    try {
      if (p) localStorage.setItem(KEY, JSON.stringify(p));
      else localStorage.removeItem(KEY);
    } catch {
      /* private mode: keep it in memory only */
    }
  }, []);

  return <Ctx.Provider value={{ player, ready, setPlayer }}>{children}</Ctx.Provider>;
}

export const usePlayer = () => useContext(Ctx);
