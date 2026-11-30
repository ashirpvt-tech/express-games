import type { Metadata, Viewport } from "next";
import { Fredoka } from "next/font/google";
import { PlayerProvider } from "@/lib/client/player";
import { SoundManager } from "@/components/Sound";
import { HtmlLang } from "@/i18n";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-fredoka", display: "swap" });

export const metadata: Metadata = {
  title: "WaschEngel Express Games",
  description: "Spielen, punkten und ab auf die WaschEngel-Bestenliste! Wellness für Ihr Fahrzeug.",
  applicationName: "WaschEngel Express Games",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "WaschEngel Games", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0a0a0b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={fredoka.variable}>
      <body className="antialiased">
        <HtmlLang />
        <SoundManager />
        <PlayerProvider>{children}</PlayerProvider>
      </body>
    </html>
  );
}
