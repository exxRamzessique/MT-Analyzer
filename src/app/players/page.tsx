import type { Metadata } from "next";
import { Suspense } from "react";
import { PlayersView } from "@/features/PlayersView";
import { LoadingBlocks } from "@/features/shared";

export const metadata: Metadata = { title: "Players" };
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlocks />}>
      <PlayersView />
    </Suspense>
  );
}
