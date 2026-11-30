import { Suspense } from "react";
import { LeaderboardView } from "@/components/LeaderboardView";

export const metadata = { title: "Leaderboard · WaschEngel Express Games" };

export default function LeaderboardPage() {
  return (
    <Suspense>
      <LeaderboardView />
    </Suspense>
  );
}
