import type { Metadata } from "next";
import { Suspense } from "react";
import { HistoryView } from "@/features/HistoryView";
import { LoadingBlocks } from "@/features/shared";

export const metadata: Metadata = { title: "History" };
export default function Page() {
  return (
    <Suspense fallback={<LoadingBlocks />}>
      <HistoryView />
    </Suspense>
  );
}
