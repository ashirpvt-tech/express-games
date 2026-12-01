"use client";
// Staff only (not linked from the customer screens): check a voucher code and
// mark it redeemed. The PIN is checked on the server (env STAFF_PIN) and kept
// in this browser tab only (sessionStorage).
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { formatDate, formatDateTime } from "@/components/RewardView";
import { api, ApiError, type RedeemStatus, type StaffReward } from "@/lib/client/api";
import { isGameId } from "@/lib/games";
import { normalizeRewardCode } from "@/lib/levels";
import { fill, useI18n } from "@/i18n";

const PIN_KEY = "we-staff-pin";

type Result =
  | { kind: "none" }
  | { kind: "found"; reward: StaffReward; now: number }
  | { kind: "redeem"; status: RedeemStatus; reward: StaffReward | null }
  | { kind: "not_found" };

export default function StaffPage() {
  const { t, locale, num } = useI18n();
  const [pin, setPin] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>({ kind: "none" });
  const [confirming, setConfirming] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (saved) setPin(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const fail = (e: unknown) => {
    const c = e instanceof ApiError ? e.code : "generic";
    if (c === "staff_wrong_pin" || c === "staff_locked") {
      setPin(null);
      try {
        sessionStorage.removeItem(PIN_KEY);
      } catch {
        /* ignore */
      }
    }
    setError(t.errors[c] ?? t.errors.generic);
  };

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.staff(pinInput, "login");
      setPin(pinInput);
      try {
        sessionStorage.setItem(PIN_KEY, pinInput);
      } catch {
        /* ignore */
      }
      setPinInput("");
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function check(e?: React.FormEvent) {
    e?.preventDefault();
    if (!pin) return;
    const normalized = normalizeRewardCode(code);
    setError(null);
    setConfirming(false);
    if (!normalized) {
      setResult({ kind: "none" });
      setError(t.errors.staff_bad_code);
      return;
    }
    setCode(normalized);
    setBusy(true);
    try {
      const r = await api.staff(pin, "check", normalized);
      if (r.status === "found" && r.reward) setResult({ kind: "found", reward: r.reward, now: new Date(r.now ?? Date.now()).getTime() });
      else setResult({ kind: "not_found" });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function redeem() {
    if (!pin || result.kind !== "found") return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.staff(pin, "redeem", result.reward.code);
      setResult({ kind: "redeem", status: (r.status ?? "not_found") as RedeemStatus, reward: r.reward ?? null });
      setConfirming(false);
      if (navigator.vibrate) navigator.vibrate(r.status === "redeemed" ? 80 : [60, 60, 60]);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setCode("");
    setResult({ kind: "none" });
    setConfirming(false);
    setError(null);
    codeRef.current?.focus();
  }

  const reward = result.kind === "found" ? result.reward : result.kind === "redeem" ? result.reward : null;
  let banner: { text: string; tone: "ok" | "bad" | "done" } | null = null;
  if (result.kind === "not_found" || (result.kind === "redeem" && result.status === "not_found")) banner = { text: t.staff.notFound, tone: "bad" };
  else if (result.kind === "found") {
    const r = result.reward;
    if (r.redeemedAt) banner = { text: fill(t.staff.alreadyRedeemed, { d: formatDateTime(r.redeemedAt, locale) }), tone: "bad" };
    else if (new Date(r.expiresAt).getTime() <= result.now) banner = { text: fill(t.staff.expired, { d: formatDate(r.expiresAt, locale) }), tone: "bad" };
    else banner = { text: t.staff.valid, tone: "ok" };
  } else if (result.kind === "redeem" && result.reward) {
    if (result.status === "redeemed") banner = { text: t.staff.redeemedNow, tone: "done" };
    else if (result.status === "already_redeemed") banner = { text: fill(t.staff.alreadyRedeemed, { d: formatDateTime(result.reward.redeemedAt, locale) }), tone: "bad" };
    else banner = { text: fill(t.staff.expired, { d: formatDate(result.reward.expiresAt, locale) }), tone: "bad" };
  }
  const canRedeem = result.kind === "found" && banner?.tone === "ok";

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="flex items-center justify-between gap-2">
        <Logo className="w-36" />
        <LanguageSwitch />
      </div>
      <h1 className="mt-4 text-3xl font-bold text-brand">{t.staff.title}</h1>
      <p className="text-white/60">{t.staff.subtitle}</p>

      {!pin ? (
        <form onSubmit={login} className="mt-6 space-y-3" data-testid="staff-login">
          <label htmlFor="pin" className="block text-sm font-semibold uppercase tracking-wide text-white/70">
            {t.staff.pinLabel}
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            className="w-full rounded-2xl bg-white px-4 py-3.5 text-2xl tracking-widest text-ink outline-none ring-brand focus:ring-4"
          />
          <button type="submit" disabled={busy || pinInput.trim().length < 4} className="btn-primary w-full rounded-full py-3.5 text-xl font-bold">
            {busy ? t.staff.working : t.staff.login}
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={check} className="mt-6 space-y-3" data-testid="staff-check">
            <label htmlFor="code" className="block text-sm font-semibold uppercase tracking-wide text-white/70">
              {t.staff.codeLabel}
            </label>
            <input
              ref={codeRef}
              id="code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setResult({ kind: "none" });
                setError(null);
              }}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="WE-XXXX-XXXX"
              maxLength={16}
              className="w-full rounded-2xl bg-white px-4 py-3.5 text-center font-mono text-[28px] font-bold tracking-wider text-ink outline-none ring-brand placeholder:text-neutral-400 focus:ring-4"
            />
            <button type="submit" disabled={busy || !code.trim()} className="btn-primary w-full rounded-full py-3.5 text-xl font-bold">
              {busy ? t.staff.working : t.staff.check}
            </button>
          </form>

          {banner && (
            <div
              data-testid="staff-result"
              data-tone={banner.tone}
              className={`animate-pop-in mt-5 rounded-3xl border-[3px] p-4 ${
                banner.tone === "ok" ? "border-emerald-400 bg-emerald-400/10" : banner.tone === "done" ? "border-brand bg-brand/15" : "border-red-400 bg-red-500/10"
              }`}
            >
              <div className={`text-center text-2xl font-black ${banner.tone === "ok" ? "text-emerald-300" : banner.tone === "done" ? "text-brand" : "text-red-300"}`}>{banner.text}</div>
              {reward && (
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[16px]">
                  <dt className="text-white/60">{t.staff.codeLabel}</dt>
                  <dd className="font-mono font-bold">{reward.code}</dd>
                  <dt className="text-white/60">{t.staff.player}</dt>
                  <dd className="font-semibold">{reward.displayName}</dd>
                  <dt className="text-white/60">{t.staff.game}</dt>
                  <dd>
                    {isGameId(reward.gameId) ? t.games[reward.gameId].name : reward.gameId} · {num(reward.score)} {t.staff.score}
                  </dd>
                  <dt className="text-white/60">{t.staff.wonOn}</dt>
                  <dd>{formatDateTime(reward.createdAt, locale)}</dd>
                  <dt className="text-white/60">{t.staff.validUntil}</dt>
                  <dd>{formatDate(reward.expiresAt, locale)}</dd>
                </dl>
              )}
              {canRedeem && !confirming && (
                <button type="button" onClick={() => setConfirming(true)} className="btn-primary mt-4 w-full rounded-full py-3.5 text-xl font-bold" data-testid="staff-redeem">
                  {t.staff.redeem}
                </button>
              )}
              {canRedeem && confirming && (
                <div className="mt-4 space-y-2">
                  <p className="text-center font-semibold">{t.staff.confirm}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setConfirming(false)} className="btn-ghost rounded-full py-3 text-lg font-semibold">
                      {t.staff.cancel}
                    </button>
                    <button type="button" onClick={redeem} disabled={busy} className="rounded-full bg-emerald-400 py-3 text-lg font-bold text-ink active:scale-95" data-testid="staff-confirm">
                      {busy ? t.staff.working : t.staff.confirmYes}
                    </button>
                  </div>
                </div>
              )}
              {(result.kind === "redeem" || (!canRedeem && result.kind !== "none")) && (
                <button type="button" onClick={next} className="btn-ghost mt-4 w-full rounded-full py-3 text-lg font-semibold">
                  {t.staff.next}
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setPin(null);
              try {
                sessionStorage.removeItem(PIN_KEY);
              } catch {
                /* ignore */
              }
              next();
            }}
            className="mt-8 self-center text-white/50 underline underline-offset-4"
          >
            {t.staff.logout}
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 text-center font-semibold text-red-300">
          {error}
        </p>
      )}
    </main>
  );
}
