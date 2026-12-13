"use client";
import { ConfirmDialog } from "@/components/ui/controls";
import { entryTitle } from "@/lib/history/model";
import { useSessionState } from "@/lib/hooks/useSessionState";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";

/** Предупреждение о несохранённой аналитике (кроме строки на Import): окно открывается по «Новая аналитика». */
export function NewAnalyticsDialog() {
  const open = useStore((s) => s.newAnalyticsOpen);
  const setOpen = useStore((s) => s.setNewAnalyticsOpen);
  const newAnalytics = useStore((s) => s.newAnalytics);
  const showToast = useStore((s) => s.showToast);
  const t = useT();
  const { saved, entry } = useSessionState();
  const close = () => setOpen(false);

  return (
    <ConfirmDialog open={open} title="Начать новую аналитику?" confirmLabel="Начать новую" danger={false} onCancel={close}
      text={saved && entry ? t("Текущая аналитика уже сохранена в историю как «{title}». Она очистится.", { title: entryTitle(entry, t.lang) }) : t("Текущая аналитика не сохранена. Она попадёт в историю как «Автосохранение» и очистится.")}
      onConfirm={() => { newAnalytics(); close(); showToast(t("Новая аналитика начата, прошлая сохранена в историю")); }} />
  );
}
