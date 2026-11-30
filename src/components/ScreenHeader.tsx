import { SoundToggle } from "./Sound";
import Link from "next/link";

export function BackArrow({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="grid h-11 w-11 place-items-center rounded-full text-brand active:bg-white/10">
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 12H5M11 18l-6-6 6-6" />
      </svg>
    </Link>
  );
}

export function ScreenHeader({ title, backHref, backLabel, right }: { title: string; backHref: string; backLabel: string; right?: React.ReactNode }) {
  return (
    <header className="relative z-10 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
      <BackArrow href={backHref} label={backLabel} />
      <h1 className="flex-1 text-center text-2xl font-semibold text-brand">{title}</h1>
      <div className="flex h-11 min-w-11 items-center justify-center gap-2">{right ?? <SoundToggle />}</div>
    </header>
  );
}
