"use client";
import { useMemo } from "react";
import { buildAnalysis, type Analysis } from "@/lib/stats/aggregate";
import { useStore } from "@/lib/store";

/** Всё производное (игроки, карты, техника, KPI) считается здесь один раз по реплеям выбранного режима. */
export function useAnalysis(): Analysis {
  const replays = useStore((s) => s.replays);
  const mode = useStore((s) => s.settings.mode);
  const clan = useStore((s) => s.settings.clan);
  const onlyClan = useStore((s) => s.settings.onlyClan);
  return useMemo(() => buildAnalysis(replays, { mode, clan, onlyClan }), [replays, mode, clan, onlyClan]);
}
