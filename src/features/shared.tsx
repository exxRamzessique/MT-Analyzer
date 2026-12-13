"use client";
import type { ReactNode } from "react";
import { EmptyState, Skeleton } from "@/components/ui/blocks";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";

export function LoadingBlocks() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-9 w-1/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/** Пока хранилище не прочитано, показываем скелетоны; без данных выбранного режима, пустое состояние. */
export function DataGate({ children, emptyTitle, emptyText }: { children: ReactNode; emptyTitle: string; emptyText: string }) {
  const hydrated = useStore((s) => s.hydrated);
  const total = useStore((s) => s.replays.length);
  const mode = useStore((s) => s.settings.mode);
  const a = useAnalysis();
  const t = useT();
  if (!hydrated) return <LoadingBlocks />;
  if (a.overview.replays === 0) {
    const other = total > 0;
    return (
      <EmptyState
        title={other ? t("В режиме {m}×{m} данных нет", { m: mode }) : emptyTitle}
        text={other ? t("В браузере есть бои другого режима. Переключите режим на Overview или загрузите реплеи {m}×{m}.", { m: mode }) : emptyText}
      />
    );
  }
  if (a.overview.withResults === 0) {
    return <EmptyState title="Итогов боёв пока нет" text="Реплеи загружены, но итогов боя в них нет. Досмотрите реплей до конца и сохраните заново." />;
  }
  return <>{children}</>;
}

export const MODE_OPTIONS = [
  { value: 7 as const, label: "7×7" },
  { value: 15 as const, label: "15×15" },
];
