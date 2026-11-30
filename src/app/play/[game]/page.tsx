import { notFound } from "next/navigation";
import { isGameId } from "@/lib/games";
import { GameScreen } from "@/components/GameScreen";

export default async function PlayPage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isGameId(game)) notFound();
  return <GameScreen gameId={game} />;
}

export function generateStaticParams() {
  return [{ game: "snake" }, { game: "bubble" }, { game: "interior" }];
}
