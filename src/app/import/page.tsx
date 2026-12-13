import type { Metadata } from "next";
import { ImportView } from "@/features/ImportView";

export const metadata: Metadata = { title: "Import" };
export default function Page() { return <ImportView />; }
