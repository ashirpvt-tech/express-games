"use client";
import Link from "next/link";
import { useI18n } from "@/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-bold text-brand">404</p>
        <p className="mt-2 text-lg text-white/75">{t.notFound.title}</p>
        <Link href="/" className="btn-primary mt-6 inline-block rounded-full px-8 py-3 text-xl font-bold">
          {t.notFound.home}
        </Link>
      </div>
    </main>
  );
}
