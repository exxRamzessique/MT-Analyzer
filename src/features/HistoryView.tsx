"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DonutChart } from "@/components/charts/DonutChart";
import { Card, EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui/blocks";
import { Button, ConfirmDialog, SearchField, Segmented } from "@/components/ui/controls";
import { Icon } from "@/components/ui/icons";
import { useUrlState } from "@/lib/hooks/useUrlState";
import {
  entryMode, entryTitle, filesInStats, fmtDate, fmtTime, groupEntriesByDay, matchesEntry, statusCounts,
  type HistoryEntry, type HistoryFile,
} from "@/lib/history/model";
import type { ImportStatus } from "@/lib/replay/types";
import { DASH, fmtInt, fmtPct } from "@/lib/stats/format";
import { useStore } from "@/lib/store";
import { LoadingBlocks } from "./shared";
import { useT } from "@/lib/i18n";

const DOT: Record<ImportStatus, string> = {
  done: "bg-win", noResults: "bg-accent2", rejected: "bg-reject", error: "bg-loss", review: "bg-warn", queued: "bg-mute", processing: "bg-mute",
};
const CHIP: Record<string, string> = {
  done: "успешно", noResults: "без результатов", rejected: "отклонён", error: "ошибка", review: "требует проверки",
};
const FORMAT_OPTIONS = [
  { value: "all", label: "Все" },
  { value: "7", label: "7×7" },
  { value: "15", label: "15×15" },
];

export function HistoryView() {
  const t = useT();
  const hydrated = useStore((s) => s.hydrated);
  const persist = useStore((s) => s.settings.persist);
  const history = useStore((s) => s.history);
  const clearHistory = useStore((s) => s.clearHistory);
  const showToast = useStore((s) => s.showToast);
  const url = useUrlState();
  const [q, setQ] = useState("");
  const [format, setFormat] = useState("all");
  const [clearOpen, setClearOpen] = useState(false);

  const filtered = useMemo(() => history.filter((e) => matchesEntry(e, q, format === "all" ? "all" : (Number(format) as 7 | 15))), [history, q, format]);
  const days = useMemo(() => groupEntriesByDay(filtered, undefined, t.lang), [filtered, t.lang]);
  const wanted = url.get("entry");
  const selected = filtered.find((e) => e.id === wanted) ?? filtered[0] ?? null;

  return (
    <>
      <PageHeader title="History" />
      {!hydrated ? <LoadingBlocks /> : (
        <>
          <div className="mb-3 flex items-center gap-2">
            <SearchField className="w-full max-w-[340px]" value={q} onChange={setQ} placeholder="Поиск по названию и файлам" />
            <Segmented label="Формат боёв" value={format} onChange={setFormat} options={FORMAT_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} />
            <span className="ml-auto text-xs text-mute">{t.plural(filtered.length, "запись")}</span>
            <Button onClick={() => setClearOpen(true)} disabled={history.length === 0}>{t("Очистить историю")}</Button>
          </div>
          {!persist && (
            <p className="mb-3 text-[11px] text-mute">
              {t("Запоминание данных выключено: история пропадёт после закрытия вкладки. Включить можно в")} <Link href="/settings" className="font-bold text-accent">Settings</Link>.
            </p>
          )}
          {history.length === 0 ? (
            <EmptyState title="История пока пуста" href="/import" actionLabel="Перейти к Import" note={false}
              text="Нажмите «Сохранить в историю» на странице Import: запись получит дату, время и снимок аналитики. Автосохранение создаёт записи само." />
          ) : filtered.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-card px-6 py-12 text-center text-xs text-mute">{t("Ничего не нашли. Попробуйте изменить запрос или формат.")}</p>
          ) : (
            <div className="grid gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <Card className="p-2 lg:max-h-[calc(100dvh-210px)] lg:overflow-y-auto">
                {days.map((d) => (
                  <div key={d.key} className="mb-2 last:mb-0">
                    <p className="caps px-2 pb-1.5 pt-2">{d.label} · {d.entries.length}</p>
                    <ul className="flex flex-col gap-0.5">
                      {d.entries.map((e) => (
                        <li key={e.id}><EntryRow entry={e} active={selected?.id === e.id} onPick={() => url.set({ entry: e.id })} /></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </Card>
              {selected && <EntryDetail key={selected.id} entry={selected} />}
            </div>
          )}
        </>
      )}
      <ConfirmDialog open={clearOpen} title="Очистить историю?" confirmLabel="Очистить"
        text={t("Все записи истории ({n}) будут удалены вместе со снимками аналитики. Текущая статистика останется на месте.", { n: history.length })}
        onCancel={() => setClearOpen(false)} onConfirm={() => { clearHistory(); setClearOpen(false); showToast(t("История очищена")); }} />
    </>
  );
}

function EntryRow({ entry, active, onPick }: { entry: HistoryEntry; active: boolean; onPick: () => void }) {
  const t = useT();
  const kinds = statusCounts(entry.files);
  const filesWord = (n: number) => t.plural(n, "файл");
  return (
    <button type="button" onClick={onPick} aria-current={active ? "true" : undefined}
      className={`relative flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors duration-300 ${active ? "bg-raise" : "hover:bg-raise/60"}`}>
      {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent" />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`truncate text-[13px] ${entry.auto ? "text-mute" : "font-bold"}`}>{entryTitle(entry, t.lang)}</span>
          {entry.auto && <span className="shrink-0 rounded-md border border-accent2 px-1.5 text-[9px] font-bold text-accent2">{t("Авто")}</span>}
        </span>
        <span className="block text-[10px] text-mute">{fmtTime(entry.createdAt, t.lang)} · {entryMode(entry) ? `${entryMode(entry)}×${entryMode(entry)} · ` : ""}{filesWord(entry.files.length)}</span>
      </span>
      <span className="flex shrink-0 gap-1" aria-hidden="true">
        {kinds.map((k) => <span key={k.status} className={`h-2 w-2 rounded-full ${DOT[k.status]}`} />)}
      </span>
    </button>
  );
}

function EntryDetail({ entry }: { entry: HistoryEntry }) {
  const t = useT();
  const renameEntry = useStore((s) => s.renameEntry);
  const removeEntry = useStore((s) => s.removeEntry);
  const showToast = useStore((s) => s.showToast);
  const [tab, setTab] = useState<"analytics" | "files">("analytics");
  const [draft, setDraft] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const filesWord = (n: number) => t.plural(n, "файл");

  const commit = () => { if (draft !== null && draft.trim() !== entryTitle(entry, t.lang)) renameEntry(entry.id, draft); setDraft(null); };

  return (
    <Card className="p-4 lg:max-h-[calc(100dvh-210px)] lg:overflow-y-auto">
      <div className="flex min-h-[34px] items-center justify-between gap-3">
        {draft === null ? (
          <h2 className="truncate text-lg font-bold">{entryTitle(entry, t.lang)}</h2>
        ) : (
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t("Название записи")} maxLength={80}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setDraft(null); }}
            className="h-[34px] min-w-0 flex-1 rounded-lg border border-accent bg-bg px-3 text-base font-bold outline-none" />
        )}
        <div className="flex shrink-0 items-center gap-1">
          {draft === null ? (
            <IconBtn label={t("Переименовать запись")} icon="edit" onClick={() => setDraft(entryTitle(entry, t.lang))} />
          ) : (
            <button type="button" aria-label={t("Сохранить название")} onClick={commit}
              className="grid h-[34px] w-[34px] place-items-center rounded-lg bg-accent text-on-accent"><Icon name="check" size={16} /></button>
          )}
          <IconBtn label={t("Убрать запись из истории")} icon="trash" onClick={() => setDel(true)} />
        </div>
      </div>
      <p className="mt-1 text-[11px] text-mute">
        {fmtDate(entry.createdAt, t.lang)} · {fmtTime(entry.createdAt, t.lang)} · {entryMode(entry) ? `${t("формат")} ${entryMode(entry)}×${entryMode(entry)} · ` : ""}{filesWord(entry.files.length)} · {t("в статистике")}: {filesInStats(entry)}
      </p>

      <div className="mt-3 flex items-center justify-between gap-3">
        <Segmented label="Вкладка записи" value={tab} onChange={setTab}
          options={[{ value: "analytics", label: t("Аналитика") }, { value: "files", label: t("Файлы") }]} />
        {tab === "analytics" && <span className="text-[11px] text-mute">{t("Снимок на момент сохранения")}</span>}
      </div>

      <div key={tab} className="fade-in mt-3">
        {tab === "files" ? <FilesTab files={entry.files} /> : <AnalyticsTab entry={entry} />}
      </div>

      <ConfirmDialog open={del} title="Убрать запись из истории?" confirmLabel="Убрать"
        text={t("Запись исчезнет из списка вместе со снимком аналитики. Бои из неё останутся в текущей статистике.")}
        onCancel={() => setDel(false)} onConfirm={() => { removeEntry(entry.id); setDel(false); showToast(t("Запись убрана из истории")); }} />
    </Card>
  );
}

function IconBtn({ label, icon, onClick }: { label: string; icon: "edit" | "trash"; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="grid h-[34px] w-[34px] place-items-center rounded-lg text-mute transition-colors duration-300 hover:bg-raise hover:text-ink">
      <Icon name={icon} size={16} />
    </button>
  );
}

function FilesTab({ files }: { files: HistoryFile[] }) {
  const t = useT();
  const kinds = statusCounts(files);
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {kinds.map((k) => (
          <li key={k.status} className="inline-flex items-center gap-2 rounded-lg bg-raise px-3 py-1 text-[11px] font-bold">
            <span className={`h-1.5 w-1.5 rounded-full ${DOT[k.status]}`} /> {k.count} {t(CHIP[k.status])}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_64px_130px] items-center gap-3 px-1 pb-1.5">
        <span className="caps">{t("Файл")}</span><span className="caps">{t("Режим")}</span><span className="caps">{t("Статус")}</span>
      </div>
      <ul className="border-t border-line">
        {files.map((f, i) => (
          <li key={`${f.fileName}-${i}`} className="grid grid-cols-[minmax(0,1fr)_64px_130px] items-center gap-3 border-b border-line px-1 py-2 last:border-b-0">
            <span className="flex min-w-0 items-center gap-2">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[f.status]}`} />
              <span className={`num truncate text-[11px] ${f.removed ? "text-mute line-through" : ""}`} title={f.fileName}>{f.fileName}</span>
            </span>
            <span className="num text-[11px] text-mute">{f.mode ? `${f.mode}×${f.mode}` : DASH}</span>
            <StatusBadge status={f.status} />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[10px] text-mute">{t("Зачёркнутое: реплей удалён из статистики. Бои из записи остаются в статистике, если убрать запись.")}</p>
    </>
  );
}

function AnalyticsTab({ entry }: { entry: HistoryEntry }) {
  const t = useT();
  const snap = entry.snapshot;
  if (!snap) {
    return <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-xs text-mute">{t("В этой записи нет боёв с результатами, снимок аналитики пуст.")}</p>;
  }
  const known = snap.wins + snap.losses;
  const max = Math.max(1, ...snap.playerStats.map((p) => p.avgDamage ?? 0));
  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        <StatCard label="Боёв" value={String(snap.battles)} sub="с результатами" />
        <StatCard label="Игроков" value={String(snap.players)} sub={t("в режиме {m}×{m}", { m: snap.mode })} />
        <StatCard label="Средний урон" value={fmtInt(snap.avgDamage)} sub="по боям" />
      </div>
      <div className="mt-4 grid items-start gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div>
          {known === 0 ? (
            <p className="py-10 text-center text-[11px] text-mute">{t("Победителей определить не удалось.")}</p>
          ) : (
            <>
              <DonutChart wins={snap.wins} losses={snap.losses} centerTop={fmtPct(snap.winrate)} centerBottom={`${snap.wins} / ${known}`} />
              <p className="mt-2 text-[11px] text-mute"><span className="text-win">●</span> {t("Победы")} <span className="num font-bold text-ink">{snap.wins} ({fmtPct(snap.wins / known)})</span></p>
              <p className="text-[11px] text-mute"><span className="text-loss">●</span> {t("Поражения")} <span className="num font-bold text-ink">{snap.losses} ({fmtPct(snap.losses / known)})</span></p>
            </>
          )}
        </div>
        <div className="min-w-0">
          <p className="caps mb-2">{t("Средний урон игроков по сессии")} · {snap.playerStats.length}</p>
          <ul className="flex max-h-[300px] flex-col gap-2 overflow-y-auto pr-2">
            {snap.playerStats.map((p, i) => (
              <li key={p.name} className="grid grid-cols-[minmax(0,110px)_minmax(0,1fr)_52px] items-center gap-3 text-[12px]">
                <span className="truncate" title={`${p.name} · ${t("боёв")}: ${p.battles}`}>{p.name}</span>
                <span className="h-1.5 rounded-full bg-raise">
                  <span className={`block h-1.5 rounded-full ${i === 0 ? "bg-accent2" : "bg-accent"}`} style={{ width: `${((p.avgDamage ?? 0) / max) * 100}%` }} />
                </span>
                <span className="num text-right font-bold">{fmtInt(p.avgDamage)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
