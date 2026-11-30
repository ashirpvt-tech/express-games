"use client";
// Central translation system. German is the default language; English is the
// second option. The choice is stored in localStorage ("we-lang") and shared by
// every screen through a tiny external store, so switching never remounts a
// game or touches the player session.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { de } from "./de";
import { en } from "./en";
import type { Strings } from "./types";

export type { Strings } from "./types";
export type Lang = "de" | "en";

export const LANGS: Lang[] = ["de", "en"];
export const DEFAULT_LANG: Lang = "de";
export const dictionaries: Record<Lang, Strings> = { de, en };
export const LOCALES: Record<Lang, string> = { de: "de-DE", en: "en-GB" };
export const LANG_STORAGE_KEY = "we-lang";

let current: Lang | null = null;
const listeners = new Set<() => void>();

export function isLang(v: unknown): v is Lang {
  return v === "de" || v === "en";
}

function read(): Lang {
  if (current === null) {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      current = isLang(saved) ? saved : DEFAULT_LANG;
    } catch {
      current = DEFAULT_LANG;
    }
  }
  return current;
}

/** Current language outside React (event handlers, canvas loops). */
export function getLang(): Lang {
  return typeof window === "undefined" ? DEFAULT_LANG : read();
}

/** Current dictionary outside React. */
export function getT(): Strings {
  return dictionaries[getLang()];
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* private mode: remember it for this visit only */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Replaces {name} placeholders, e.g. fill("Reihe {r}", { r: 3 }). */
export function fill(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function formatNumber(n: number, lang: Lang = getLang()) {
  return n.toLocaleString(LOCALES[lang]);
}

export function useI18n() {
  // The server (and the first client render) always uses German, then the
  // saved preference takes over after hydration.
  const lang = useSyncExternalStore(subscribe, getLang, () => DEFAULT_LANG);
  const locale = LOCALES[lang];
  const num = useCallback((n: number) => n.toLocaleString(locale), [locale]);
  return { t: dictionaries[lang], lang, locale, setLang, num };
}

/** Keeps <html lang> in sync with the chosen language. */
export function HtmlLang() {
  const { lang } = useI18n();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
