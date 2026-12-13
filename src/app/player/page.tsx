import type { Metadata } from "next";
import { Suspense } from "react";
import { PlayerView } from "@/features/PlayerView";
import { LoadingBlocks } from "@/features/shared";

export const metadata: Metadata = { title: "Игрок" };
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlocks />}>
      <PlayerView />
    </Suspense>
  );
}
