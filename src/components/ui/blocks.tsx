"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ImportStatus } from "@/lib/replay/types";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";

export function PageHeader({ title, right, left }: { title: string; right?: ReactNode; left?: ReactNode }) {
  const t = useT();
  return (
    <div className="mb-4 flex min-h-9 items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {left}
        <h1 className="truncate text-xl font-bold">{t(title)}</h1>
      </div>
      {right}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-line bg-card ${className}`}>{children}</section>;
}

export function StatCard({ label, value, sub, accent, muted }: { label: string; value: string; sub?: string; accent?: boolean; muted?: boolean }) {
  const t = useT();
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2.5">
      <p className="text-[10px] text-mute">{t(label)}</p>
      <p className={`num text-[22px] font-bold leading-tight ${muted ? "text-mute" : accent ? "text-accent" : "text-ink"}`}>{value}</p>
      {sub !== undefined && <p className="text-[9px] text-mute">{t(sub)}</p>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function EmptyState({
  title, text, action = true, actionLabel = "Загрузить реплеи", href = "/import", note = "Поддерживаются файлы .mtreplay",
}: { title: string; text: string; action?: boolean; actionLabel?: string; href?: string; note?: string | false }) {
  const t = useT();
  return (
    <div className="grid place-items-center rounded-lg border border-dashed border-line bg-card px-6 py-14 text-center">
      <div>
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-line bg-raise text-accent">
          <Icon name="import" size={28} />
        </div>
        <h2 className="mt-5 text-base font-bold">{t(title)}</h2>
        <p className="mx-auto mt-1.5 max-w-md text-[11px] text-mute">{t(text)}</p>
        {action && (
          <>
            <Link href={href} className="mt-5 inline-flex rounded-md bg-accent px-5 py-2.5 text-[11px] font-bold text-on-accent hover:brightness-110">
              {t(actionLabel)}
            </Link>
            {note && <p className="mt-3 text-[9px] text-mute">{t(note)}</p>}
          </>
        )}
      </div>
    </div>
  );
}

const STATUS: Record<ImportStatus, { label: string; cls: string }> = {
  queued: { label: "В очереди", cls: "border-mute text-mute" },
  processing: { label: "Обрабатывается", cls: "border-accent2 text-accent2" },
  done: { label: "Обработан", cls: "border-win text-win" },
  noResults: { label: "Нет результатов", cls: "border-accent2 text-accent2" },
  rejected: { label: "Отклонён", cls: "border-reject text-reject" },
  error: { label: "Ошибка обработки", cls: "border-loss text-loss" },
  review: { label: "Требует проверки", cls: "border-warn text-warn" },
};

export function StatusBadge({ status }: { status: ImportStatus }) {
  const t = useT();
  const s = STATUS[status];
  return (
    <span className={`relative inline-flex min-w-[116px] items-center justify-center overflow-hidden rounded-md border px-2 py-1 text-[10px] font-bold ${s.cls}`}>
      {t(s.label)}
      {status === "processing" && <span className="absolute inset-x-0 bottom-0 h-0.5 animate-pulse bg-accent2" />}
    </span>
  );
}
