import type { Metadata } from "next";
import { Suspense } from "react";
import { MapsView } from "@/features/MapsView";
import { LoadingBlocks } from "@/features/shared";

export const metadata: Metadata = { title: "Maps & Vehicles" };
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlocks />}>
      <MapsView />
    </Suspense>
  );
}
