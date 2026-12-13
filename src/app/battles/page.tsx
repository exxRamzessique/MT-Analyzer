import type { Metadata } from "next";
import { Suspense } from "react";
import { BattlesView } from "@/features/BattlesView";
import { LoadingBlocks } from "@/features/shared";

export const metadata: Metadata = { title: "Battles" };
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlocks />}>
      <BattlesView />
    </Suspense>
  );
}
