"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { Bubbles, Foam } from "@/components/Bubbles";
import { HeroCar, TrophyIcon } from "@/components/Art";
import { GameCard } from "@/components/GameCard";
import { SoundToggle } from "@/components/Sound";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { GAME_IDS, type GameId } from "@/lib/games";
import { NAME_MAX, validateDisplayName } from "@/lib/validation";
import { api, ApiError } from "@/lib/client/api";
import { usePlayer } from "@/lib/client/player";
import { useI18n } from "@/i18n";
import { VoucherBanner } from "@/components/VoucherBanner";

export default function Home() {
  const router = useRouter();
  const { t } = useI18n();
  const { player, ready, setPlayer } = usePlayer();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const needsName = ready && (!player || editing);

  async function register(next: string) {
    const v = validateDisplayName(name);
    if (!v.ok) {
      setError(t.nameErrors[v.error]);
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const p = await api.registerPlayer(v.name);
      setPlayer(p);
      setEditing(false);
      router.push(next);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "generic";
      setError(t.nameErrors[code.replace(/^name_/, "")] ?? t.errors[code] ?? t.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  function go(next: string) {
    if (needsName) void register(next);
    else router.push(next);
  }

  function pickGame(id: GameId) {
    if (needsName && !name.trim()) {
      setError(t.nameErrors.too_short);
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    go(`/play/${id}`);
  }

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden px-5 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(255,213,0,0.18),transparent_65%)]" />
      <div className="water-glow pointer-events-none absolute inset-x-0 bottom-0 h-96" />
      <Bubbles />
      <header className="relative z-10 -mx-1 flex items-center justify-between gap-2">
        <LanguageSwitch />
        <SoundToggle />
      </header>

      <Logo priority className="relative mx-auto mt-3 w-[78%] max-w-[310px] drop-shadow-[0_0_24px_rgba(255,213,0,0.25)]" />

      <section className="relative mt-4 text-center">
        <h1 className="text-[44px] font-bold leading-[0.95] drop-shadow-[0_3px_0_rgba(0,0,0,0.6)]">
          <span className="block text-white">{t.home.titleTop}</span>
          <span className="shimmer-text block">{t.home.titleBottom}</span>
        </h1>
        <p className="mx-auto mt-3 max-w-[290px] text-lg leading-snug text-white/85">{t.home.intro}</p>
      </section>

      <HeroCar className="animate-bob relative -mx-5 mt-2 w-[calc(100%+2.5rem)]" />

      <form
        className="relative -mt-2 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          go("/games");
        }}
      >
        {!ready ? (
          <div className="h-14" />
        ) : needsName ? (
          <div>
            <label htmlFor="name" className="sr-only">
              {t.home.nameLabel}
            </label>
            <div className={`flex items-center gap-3 rounded-full bg-white px-5 py-3.5 text-ink ${error ? "ring-4 ring-red-400" : ""}`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-neutral-500" fill="currentColor" aria-hidden>
                <path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z" />
              </svg>
              <input
                ref={inputRef}
                id="name"
                name="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                maxLength={NAME_MAX}
                autoComplete="nickname"
                autoCapitalize="words"
                enterKeyHint="go"
                placeholder={t.home.namePlaceholder}
                className="min-w-0 flex-1 bg-transparent text-lg font-medium outline-none placeholder:text-neutral-500"
              />
              <span className="text-xs tabular-nums text-neutral-400">
                {name.length}/{NAME_MAX}
              </span>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-center text-[15px] font-medium text-red-300">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-line bg-coal/90 px-4 py-3">
            <div>
              <div className="text-sm text-white/60">{t.home.welcomeBack}</div>
              <div className="text-xl font-semibold text-brand">{player?.displayName}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setName(player?.displayName ?? "");
              }}
              className="rounded-full border border-white/25 px-3 py-1.5 text-sm text-white/80 active:bg-white/10"
            >
              {t.home.changeName}
            </button>
          </div>
        )}

        <button type="submit" disabled={busy || !ready} className="btn-primary btn-shine flex w-full items-center justify-center gap-2 rounded-full py-4 text-2xl font-bold">
          {busy ? t.home.saving : t.home.play}
          {!busy && (
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
      </form>

      {ready && player && <VoucherBanner className="mt-5" />}
      <div className="relative mt-7 mb-3 flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.2em] text-brand/90">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-brand/50" />
        {t.select.title}
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-brand/50" />
      </div>
      <section className="relative space-y-3">
        {GAME_IDS.map((id) => (
          <GameCard key={id} id={id} featured={id === "memory_match"} onClick={() => pickGame(id)} />
        ))}
      </section>

      <Link href="/leaderboard" className="btn-ghost relative mt-5 flex items-center justify-center gap-2 rounded-full py-3.5 text-xl font-semibold">
        <TrophyIcon className="h-6 w-6 text-brand" />
        {t.home.leaderboard}
      </Link>

      <Foam className="relative -mx-5 mt-8 h-14 w-[calc(100%+2.5rem)]" />
    </main>
  );
}
