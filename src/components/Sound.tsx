"use client";
import { useEffect, useSyncExternalStore } from "react";
import { isSoundEnabled, playSound, setSoundEnabled, subscribeSound, unlockAudio } from "@/lib/client/sound";
import { useI18n } from "@/i18n";

/** Unlocks audio on the first touch/click and plays the button click sound. */
export function SoundManager() {
  useEffect(() => {
    const onDown = (e: Event) => {
      unlockAudio();
      const el = (e.target as Element | null)?.closest?.("button, a");
      if (el && !el.closest("[data-nosound]") && !(el as HTMLButtonElement).disabled) playSound("click");
    };
    const onKey = () => unlockAudio();
    window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("keydown", onKey, { capture: true });
    // iOS sometimes needs touchend as the unlocking gesture
    window.addEventListener("touchend", onKey, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("touchend", onKey, { capture: true });
    };
  }, []);
  return null;
}

export function useSoundEnabled() {
  return useSyncExternalStore(subscribeSound, isSoundEnabled, () => true);
}

export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useSoundEnabled();
  const { t } = useI18n();
  return (
    <button
      type="button"
      data-nosound
      data-testid="sound-toggle"
      aria-pressed={on}
      aria-label={on ? t.sound.turnOff : t.sound.turnOn}
      onClick={() => {
        setSoundEnabled(!on);
        if (!on) setTimeout(() => playSound("click"), 30);
      }}
      className={`grid h-11 w-11 place-items-center rounded-full border-2 transition active:scale-90 ${
        on ? "border-brand/80 bg-brand/10 text-brand" : "border-white/25 bg-white/5 text-white/50"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fillOpacity="0.25" />
        {on ? (
          <>
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
          </>
        ) : (
          <path d="M16 9.5l5 5M21 9.5l-5 5" />
        )}
      </svg>
    </button>
  );
}
