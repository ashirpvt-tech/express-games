"use client";
// The €5 voucher: the ticket with the reward code and the special winner screen
// shown when a Level 3 run has been verified by the server.
import { useEffect } from "react";
import { fill, useI18n } from "@/i18n";
import { playSound } from "@/lib/client/sound";
import { Logo } from "./Logo";
import { VoucherIcon } from "./Levels";
import { Foam } from "./Bubbles";

const COLORS = ["#ffd500", "#22d3ee", "#ffffff", "#f472b6", "#2f9bff", "#a3e635"];
const CONFETTI = Array.from({ length: 40 }, (_, i) => ({
  left: (i * 29) % 100,
  delay: (i % 9) * 0.18,
  color: COLORS[i % COLORS.length],
  dur: 2.4 + (i % 5) * 0.4,
  w: 6 + (i % 3) * 3,
}));
const COINS = Array.from({ length: 10 }, (_, i) => ({ left: 5 + ((i * 37) % 90), delay: 0.3 + (i % 5) * 0.35, dur: 2.6 + (i % 3) * 0.5 }));
const BURST = Array.from({ length: 20 }, (_, i) => ({ a: (360 / 20) * i, d: 110 + (i % 4) * 26, color: COLORS[i % COLORS.length] }));

export function formatDate(iso: string | null | undefined, locale: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(iso: string | null | undefined, locale: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** The voucher ticket with the big reward code. */
export function VoucherTicket({
  code,
  playerName,
  gameName,
  expiresAt,
  redeemedAt,
  expired,
  animate = true,
}: {
  code: string;
  playerName?: string;
  gameName?: string;
  expiresAt?: string | null;
  redeemedAt?: string | null;
  expired?: boolean;
  animate?: boolean;
}) {
  const { t, locale } = useI18n();
  const used = Boolean(redeemedAt) || Boolean(expired);
  return (
    <div
      className={`relative w-full max-w-[330px] ${used ? "opacity-70 grayscale-[0.6]" : ""}`}
      style={animate ? { animation: "ticket-in 0.8s 0.25s cubic-bezier(0.2,0.9,0.3,1.2) both" } : undefined}
      data-testid="voucher-ticket"
    >
      <div className="relative overflow-hidden rounded-[26px] border-[3px] border-brand bg-gradient-to-br from-[#fff7c2] via-brand to-[#f5b000] p-[3px] shadow-[0_0_40px_rgba(255,213,0,0.55)]">
        <div className="relative rounded-[22px] bg-ink px-4 pb-4 pt-3 text-center">
          {/* punched holes */}
          <span aria-hidden className="absolute -left-4 top-[33%] h-8 w-8 rounded-full border-[3px] border-brand bg-ink" />
          <span aria-hidden className="absolute -right-4 top-[33%] h-8 w-8 rounded-full border-[3px] border-brand bg-ink" />
          <div className="flex items-center justify-between gap-2">
            <Logo className="w-24" />
            <VoucherIcon className="h-8 w-12" />
          </div>
          <div className="mt-1 text-[40px] font-black leading-none text-brand drop-shadow-[0_0_14px_rgba(255,213,0,0.55)]">{t.reward.amount}</div>
          <div className="mx-1 my-3 border-t-2 border-dashed border-brand/50" />
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{t.reward.codeLabel}</div>
          <div
            data-testid="reward-code"
            className="mt-1 select-all rounded-2xl border-2 border-white/80 bg-white px-2 py-2 font-mono text-[30px] font-black tracking-[0.08em] text-ink"
            style={{
              backgroundImage: "linear-gradient(110deg, #fff 30%, #fff6c4 45%, #fff 60%)",
              backgroundSize: "250% 100%",
              animation: used ? undefined : "code-shine 2.6s linear infinite",
            }}
          >
            {code}
          </div>
          <div className="mt-2 space-y-0.5 text-[14px] text-white/75">
            {playerName && <div>{fill(t.reward.forPlayer, { name: playerName })}{gameName ? ` · ${gameName}` : ""}</div>}
            {redeemedAt ? (
              <div className="font-bold text-red-300">{fill(t.reward.statusRedeemed, { d: formatDate(redeemedAt, locale) })}</div>
            ) : expired ? (
              <div className="font-bold text-red-300">{fill(t.reward.statusExpired, { d: formatDate(expiresAt, locale) })}</div>
            ) : (
              expiresAt && (
                <div>
                  <span className="font-semibold text-emerald-300">✓ {fill(t.reward.validUntil, { d: formatDate(expiresAt, locale) })}</span> · {t.reward.oneUse}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Full-screen celebration after a verified Level 3 run. */
export function WinnerView({
  code,
  playerName,
  gameName,
  expiresAt,
  onContinue,
}: {
  code: string;
  playerName: string;
  gameName: string;
  expiresAt: string | null | undefined;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    const id = setTimeout(() => playSound("jackpot"), 200);
    if (navigator.vibrate) navigator.vibrate([60, 60, 120]);
    return () => clearTimeout(id);
  }, []);

  return (
    <div
      data-testid="winner"
      className="relative flex flex-1 flex-col items-center overflow-y-auto overflow-x-hidden px-5 text-center [&>*]:shrink-0"
      style={{ touchAction: "pan-y" }}
    >
      {/* celebration layers */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[30%] h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 opacity-70"
          style={{
            background: "repeating-conic-gradient(rgba(255,213,0,0.22) 0 9deg, transparent 9deg 22deg)",
            maskImage: "radial-gradient(circle, #000 20%, transparent 65%)",
            WebkitMaskImage: "radial-gradient(circle, #000 20%, transparent 65%)",
            animation: "rays-spin 16s linear infinite",
          }}
        />
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="absolute top-0 block rounded-sm"
            style={{ left: `${c.left}%`, width: c.w, height: c.w * 1.4, background: c.color, animation: `confetti-fall ${c.dur}s ${c.delay}s ease-in 3 both` }}
          />
        ))}
        {COINS.map((c, i) => (
          <span
            key={`c${i}`}
            className="absolute top-0 grid h-9 w-9 place-items-center rounded-full border-2 border-[#a87300] bg-[radial-gradient(circle_at_35%_30%,#fff3a0,#ffd500_55%,#d18a00)] text-sm font-black text-[#7a5200]"
            style={{ left: `${c.left}%`, animation: `coin-rain ${c.dur}s ${c.delay}s ease-in 2 both` }}
          >
            €
          </span>
        ))}
      </div>

      <div className="relative mt-2 grid h-24 w-24 place-items-center">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,213,0,0.55),transparent_70%)]" />
        <div className="absolute left-1/2 top-1/2">
          {BURST.map((b, i) => (
            <span
              key={i}
              className="absolute block h-3 w-3 rounded-full"
              style={{ background: b.color, ["--a" as string]: `${b.a}deg`, ["--d" as string]: `${b.d}px`, animation: "burst-out 1s 0.15s ease-out both" }}
            />
          ))}
        </div>
        <span className="animate-pop-in relative text-[64px] leading-none drop-shadow-[0_6px_16px_rgba(255,213,0,0.6)]">🏆</span>
      </div>

      <h2
        className="shimmer-text relative mt-1 text-[38px] font-black leading-tight"
        style={{ animation: "banner-in 0.6s 0.1s cubic-bezier(0.2,0.9,0.3,1.3) both" }}
      >
        {t.reward.congrats}
      </h2>
      <p className="relative mt-1 max-w-[320px] text-[23px] font-extrabold leading-tight text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.7)]">{t.reward.won}</p>

      <div className="relative mt-4 flex w-full justify-center">
        <VoucherTicket code={code} playerName={playerName} gameName={gameName} expiresAt={expiresAt} />
      </div>

      <div className="relative mt-4 flex max-w-[330px] items-start gap-2 rounded-2xl border-2 border-aqua/60 bg-aqua/10 px-3 py-2.5 text-left text-[16px] font-semibold leading-snug text-white">
        <span className="text-2xl leading-none" aria-hidden>
          🧾
        </span>
        <span>{t.reward.show}</span>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="btn-primary btn-shine relative mt-5 w-full max-w-xs rounded-full py-3.5 text-xl font-bold"
        data-testid="winner-continue"
      >
        {t.reward.seeScore}
      </button>
      <div className="min-h-3 flex-1" />
      <Foam className="relative -mx-5 mt-4 h-10 w-[calc(100%+2.5rem)] shrink-0" />
    </div>
  );
}
