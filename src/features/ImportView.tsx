"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Card, PageHeader, StatusBadge } from "@/components/ui/blocks";
import { Button, Checkbox, ConfirmDialog, Segmented } from "@/components/ui/controls";
import { useNewAnalytics } from "@/lib/hooks/useNewAnalytics";
import { useT } from "@/lib/i18n";
import { Icon } from "@/components/ui/icons";
import { entryTitle } from "@/lib/history/model";
import { useSessionState } from "@/lib/hooks/useSessionState";
import { importFiles } from "@/lib/importer";
import { DASH } from "@/lib/stats/format";
import type { ImportItem, ImportStatus } from "@/lib/replay/types";
import { useStore } from "@/lib/store";
import { MODE_OPTIONS } from "./shared";

const SUMMARY: { label: string; statuses: ImportStatus[]; cls: string }[] = [
  { label: "успешно", statuses: ["done"], cls: "text-win" },
  { label: "без результатов", statuses: ["noResults"], cls: "text-accent2" },
  { label: "отклонено", statuses: ["rejected"], cls: "text-reject" },
  { label: "ошибка", statuses: ["error"], cls: "text-loss" },
  { label: "требует проверки", statuses: ["review"], cls: "text-warn" },
  { label: "в очереди и обработке", statuses: ["queued", "processing"], cls: "text-mute" },
];

type FilterKey = "all" | "done" | "noResults" | "rejected" | "error";
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Все" }, { key: "done", label: "Успешно" }, { key: "noResults", label: "Без рез." },
  { key: "rejected", label: "Отклонено" }, { key: "error", label: "Ошибка" },
];

export function ImportView() {
  const t = useT();
  const queue = useStore((s) => s.queue);
  const mode = useStore((s) => s.settings.mode);
  const setSetting = useStore((s) => s.setSetting);
  const replays = useStore((s) => s.replays);
  const removeReplays = useStore((s) => s.removeReplays);
  const removeItems = useStore((s) => s.removeItems);
  const saveToHistory = useStore((s) => s.saveToHistory);
  const clearCurrent = useStore((s) => s.clearCurrent);
  const startNew = useNewAnalytics();
  const showToast = useStore((s) => s.showToast);
  const session = useSessionState();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [del, setDel] = useState<ImportItem[] | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Record<FilterKey, number> = { all: queue.length, done: 0, noResults: 0, rejected: 0, error: 0 };
    for (const q of queue) {
      const k = q.status === "review" ? "error" : q.status;
      if (k in c) c[k as FilterKey] += 1;
    }
    return c;
  }, [queue]);
  const visible = queue.filter((q) => filter === "all" || (q.status === "review" ? "error" : q.status) === filter);
  const pickedVisible = visible.filter((q) => picked.has(q.id));
  const byId = useMemo(() => new Map(replays.map((r) => [r.id, r])), [replays]);

  const take = (list: FileList | null) => {
    if (list && list.length) importFiles([...list]);
    if (input.current) input.current.value = "";
  };
  const busy = queue.some((q) => q.status === "queued" || q.status === "processing");
  const openPicker = () => input.current?.click();

  const togglePick = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allPicked = visible.length > 0 && pickedVisible.length === visible.length;
  const askRemove = (list: ImportItem[]) => {
    // реплеи, которые попали в статистику, удаляем с подтверждением; остальные строки просто убираем
    if (list.some((q) => q.replayId)) setDel(list);
    else { removeItems(list.map((q) => q.id)); setPicked(new Set()); }
  };
  const statusLine = session.empty ? t("пусто") : session.saved ? t("сохранена") : t("не сохранена");

  return (
    <>
      <PageHeader title="Import" />
      <div className="grid gap-3.5 lg:grid-cols-[1.6fr_1fr]">
        {/* вся пунктирная зона кликабельна и принимает перетаскивание */}
        <div role="button" tabIndex={0} aria-label={t("Выбрать файлы реплеев")} onClick={openPicker}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPicker(); } }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files); }}
          className={`cursor-pointer rounded-lg border border-dashed px-6 py-8 text-center transition-[background-color,border-color] duration-300 ${drag ? "border-accent bg-raise" : "border-accent/60 bg-card"}`}>
          <Icon name="import" size={26} className="mx-auto text-accent" />
          <p className="mt-3 text-base font-bold">{t("Перетащите реплеи сюда")}</p>
          <p className="mt-1 text-[11px] text-mute">{t("Нажмите в любом месте зоны или перетащите файлы .mtreplay. Данные не покидают ваш браузер.")}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Button variant="primary" className="min-w-[150px]" onClick={(e) => { e.stopPropagation(); openPicker(); }}>{t("Выбрать файлы")}</Button>
            <div onClick={(e) => e.stopPropagation()}>
              <Segmented label="Режим боёв" options={MODE_OPTIONS} value={mode} onChange={(v) => setSetting("mode", v)}
                disabled={session.lock === null ? [] : MODE_OPTIONS.map((o) => o.value).filter((v) => v !== session.lock)}
                disabledHint="Пока в аналитике есть реплеи, формат сменить нельзя" onBlocked={() => showToast(t("Формат нельзя сменить, пока в аналитике есть реплеи. Очистите аналитику или начните новую."))} />
            </div>
          </div>
          <p className="mt-3 text-[10px] text-mute">
            {session.lock !== null
              ? t("Формат {m}×{m} закреплён за загруженными реплеями. Чтобы сменить его, очистите аналитику или начните новую.", { m: session.lock })
              : t("Реплеи другого режима отклоняются и в статистику не попадают.")}
          </p>
          <input ref={input} type="file" multiple accept=".mtreplay,.wotreplay" className="hidden" onClick={(e) => e.stopPropagation()}
            onChange={(e) => take(e.target.files)} />
        </div>

        <Card className="p-4">
          <h2 className="text-[13px] font-bold">{t("Сводка загрузки")}</h2>
          {queue.length === 0 ? (
            <p className="mt-3 text-[11px] text-mute">{t("Пока ничего не загружено.")}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {SUMMARY.map((s) => {
                const n = queue.filter((q) => s.statuses.includes(q.status)).length;
                return <li key={s.label} className={n ? s.cls : "text-mute"}><span className="num font-bold">{n}</span> {t(s.label)}</li>;
              })}
            </ul>
          )}
          {queue.length > 0 && !busy && (
            <Link href="/" className="mt-4 inline-block text-[11px] font-bold text-accent">{t("Перейти к обзору")}</Link>
          )}
        </Card>
      </div>

      <Card className="mt-3.5 flex flex-wrap items-center gap-3 px-4 py-2.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${session.empty ? "bg-mute" : session.saved ? "bg-win" : "bg-warn"}`} aria-hidden="true" />
        <p className="min-w-0 flex-1 text-xs text-mute">
          {t("Текущая аналитика")}: <span className="num font-bold text-ink">{t.plural(session.count, "реплей")}</span> ·{" "}
          <span className={session.empty ? "" : session.saved ? "text-win" : "font-bold text-warn"}>{statusLine}</span>
        </p>
        <Button variant="primary" disabled={session.empty || busy} onClick={() => { const e = saveToHistory(); if (e) showToast(t("Сохранено в историю: «{title}»", { title: entryTitle(e, t.lang) })); }}>{t("Сохранить в историю")}</Button>
        <Button onClick={startNew}>{t("Новая аналитика")}</Button>
        <Button variant="danger" className="!border !border-loss !bg-transparent !text-loss" disabled={session.empty || busy} onClick={() => setClearOpen(true)}>{t("Очистить")}</Button>
      </Card>

      <Card className="mt-3.5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
              className={`h-[28px] rounded-md px-3 text-[11px] font-bold transition-colors duration-300 ${filter === f.key ? "bg-accent text-on-accent" : "bg-raise text-mute hover:text-ink"}`}>
              {t(f.label)} <span className="num">{counts[f.key]}</span>
            </button>
          ))}
          <span className="ml-auto text-[11px] text-mute">{t("Выбрано")}: <span className="num font-bold text-ink">{picked.size}</span></span>
          <Button variant="danger" className="!h-[28px] !px-3 text-[11px]" disabled={picked.size === 0 || busy}
            onClick={() => askRemove(queue.filter((q) => picked.has(q.id)))}>{t("Удалить выбранные")}</Button>
        </div>
        {visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-mute">{queue.length === 0 ? t("Файлы появятся здесь со статусом каждого.") : t("С таким статусом файлов нет.")}</p>
        ) : (
          <>
            <div className="border-b border-line px-4 py-2 text-[11px] text-mute">
              <Checkbox checked={allPicked} label="Выбрать все"
                onChange={() => setPicked((p) => { const n = new Set(p); visible.forEach((q) => (allPicked ? n.delete(q.id) : n.add(q.id))); return n; })}>
                {t("Выбрать все")} · {visible.length}
              </Checkbox>
            </div>
            <ul>
              {visible.map((q) => {
                const r = q.replayId ? byId.get(q.replayId) : undefined;
                return (
                  <li key={q.id} className="card-in flex items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0">
                    <Checkbox label={`${t("Выбрать")} ${q.fileName}`} checked={picked.has(q.id)} onChange={() => togglePick(q.id)} />
                    <span className="num w-[26%] min-w-0 truncate text-[11px]" title={q.fileName}>{q.fileName}</span>
                    <StatusBadge status={q.status} />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-mute">{r && q.status === "done" ? `${t(r.map)} · ${r.mode}×${r.mode}` : q.reason ? t.reason(q.reason) : ""}</span>
                    <span className="num w-[112px] shrink-0 text-right text-[11px] text-mute" title={t("Время боя из реплея")}>{r?.dateTime ? r.dateTime.slice(0, 16) : DASH}</span>
                    <button type="button" aria-label={q.replayId ? t("Удалить {f} из статистики", { f: q.fileName }) : t("Убрать {f} из списка", { f: q.fileName })}
                      title={q.replayId ? t("Удалить реплей из статистики") : t("Убрать из списка")} disabled={q.status === "processing"}
                      onClick={() => askRemove([q])}
                      className="-mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-mute transition-colors duration-300 hover:bg-loss/15 hover:text-loss focus-visible:bg-loss/15 focus-visible:text-loss disabled:opacity-40">
                      <Icon name="close" size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog open={del !== null} title={del && del.length > 1 ? "Удалить реплеи?" : "Удалить реплей?"} confirmLabel="Удалить"
        text={del && (del.length === 1
          ? t("Реплей «{f}» будет удалён и вычтен из статистики. Чтобы вернуть его, файл придётся загрузить заново.", { f: del[0].fileName })
                      : t("Выбранные файлы ({n}) будут убраны из списка, а их реплеи вычтены из статистики. Чтобы вернуть их, файлы придётся загрузить заново.", { n: del.length }))}
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) {
            const ids = del.flatMap((q) => (q.replayId ? [q.replayId] : []));
            if (ids.length) { removeReplays(ids); showToast(ids.length > 1 ? t("Удалено реплеев: {n}", { n: ids.length }) : t("Реплей удалён из статистики")); }
            removeItems(del.map((q) => q.id));
            setPicked(new Set());
          }
          setDel(null);
        }} />
      <ConfirmDialog open={clearOpen} title="Очистить текущую аналитику?" confirmLabel="Очистить"
        text={t("Статистика ({n}) и список файлов будут очищены. Записи истории останутся на месте.", { n: t.plural(session.count, "реплей") })}
        onCancel={() => setClearOpen(false)} onConfirm={() => { clearCurrent(); setPicked(new Set()); setClearOpen(false); showToast(t("Текущая аналитика очищена")); }} />
    </>
  );
}
