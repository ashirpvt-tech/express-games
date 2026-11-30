"use client";
import { LANGS, fill, useI18n } from "@/i18n";

const FLAGS = { de: "🇩🇪", en: "🇬🇧" } as const;

/** 🇩🇪 Deutsch | 🇬🇧 English. Switching only changes the text on screen. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { t, lang, setLang } = useI18n();
  return (
    <div
      role="radiogroup"
      aria-label={t.language.label}
      data-testid="language-switch"
      className={`flex items-center rounded-full border-2 border-brand/60 bg-black/50 p-0.5 text-[15px] font-semibold backdrop-blur ${className}`}
    >
      {LANGS.map((l) => {
        const active = l === lang;
        const name = t.language.names[l];
        return (
          <button
            key={l}
            type="button"
            role="radio"
            lang={l}
            aria-checked={active}
            aria-label={active ? name : fill(t.language.switchTo, { name })}
            data-lang={l}
            onClick={() => setLang(l)}
            className={`flex h-9 items-center gap-1.5 rounded-full px-3 transition active:scale-95 ${active ? "bg-brand text-ink" : "text-white/80"}`}
          >
            <span aria-hidden className="text-lg leading-none">
              {FLAGS[l]}
            </span>
            {name}
          </button>
        );
      })}
    </div>
  );
}
