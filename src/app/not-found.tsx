import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-bold text-brand">404</p>
        <Link href="/" className="btn-primary mt-6 inline-block rounded-full px-8 py-3 text-xl font-bold">
          WaschEngel Express Games
        </Link>
      </div>
    </main>
  );
}
