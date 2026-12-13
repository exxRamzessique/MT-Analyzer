"use client";
import { useRef, useState, type ReactNode } from "react";
import { Card, PageHeader } from "@/components/ui/blocks";
import { Button, ConfirmDialog, Segmented, Toggle } from "@/components/ui/controls";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import type { Settings } from "@/lib/replay/types";
import { analysisToCsv } from "@/lib/stats/aggregate";
import { buildExport, downloadText, mergeReplays, parseExport } from "@/lib/storage/exportImport";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";

function Section({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return (
    <div>
      <div className="caps bg-raise px-5 py-2">{t(title)}</div>
      <div className="divide-y divide-line px-5">{children}</div>
    </div>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex min-h-[46px] items-center justify-between gap-4 py-1.5">
      <span className="min-w-0 basis-[34%] text-[13px] font-bold">{t(title)}</span>
      <span className="min-w-0 flex-1 text-[11px] text-mute">{hint ? t(hint) : hint}</span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

export function SettingsView() {
  const t = useT();
  const s = useStore((st) => st.settings);
  const set = useStore((st) => st.setSetting);
  const replays = useStore((st) => st.replays);
  const history = useStore((st) => st.history);
  const addEntries = useStore((st) => st.addEntries);
  const storageOk = useStore((st) => st.storageOk);
  const addMany = useStore((st) => st.addMany);
  const replaceSettings = useStore((st) => st.replaceSettings);
  const clearAll = useStore((st) => st.clearAll);
  const showToast = useStore((st) => st.showToast);
  const a = useAnalysis();
  const [confirm, setConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const byMode = (m: 7 | 15) => replays.filter((r) => r.mode === m).length;
  const tg = <K extends keyof Settings>(k: K, label: string) => (
    <Toggle label={label} checked={s[k] as boolean} onChange={(v) => set(k, v as Settings[K])} />
  );
  const stamp = new Date().toISOString().slice(0, 10);

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    const parsed = parseExport(await f.text());
    if (!parsed.ok) { showToast(t(parsed.error)); return; }
    const { added, skipped } = mergeReplays(replays, parsed.replays);
    addMany(added);
    const entries = addEntries(parsed.history);
    if (parsed.settings) replaceSettings({ ...parsed.settings, persist: s.persist });
    showToast(t("Добавлено боёв: {a}, пропущено: {s}", { a: added.length, s: skipped }) + (entries ? t(", записей истории: {n}", { n: entries }) : ""));
    if (file.current) file.current.value = "";
  };

  return (
    <>
      <PageHeader title="Settings" />
      <Card className="overflow-hidden pb-2">
        <Section title="Внешний вид">
          <Row title="Тема">
            <Segmented size="sm" label="Тема" value={s.theme} onChange={(v) => set("theme", v)}
              options={[{ value: "dark", label: t("Тёмная") }, { value: "light", label: t("Светлая") }, { value: "system", label: t("Системная") }]} />
          </Row>
          <Row title="Плотность таблиц">
            <Segmented size="sm" label="Плотность таблиц" value={s.density} onChange={(v) => set("density", v)}
              options={[{ value: "compact", label: t("Компактная") }, { value: "normal", label: t("Обычная") }]} />
          </Row>
        </Section>
        <Section title="Таблицы">
          <Row title="Показывать реплеи без результатов" hint="Остаются в загруженных файлах">{tg("showNoResults", "Показывать реплеи без результатов")}</Row>
          <Row title="Клан соперников под картой" hint="В шапке столбца">{tg("showOpponentClan", "Клан соперников под картой")}</Row>
          <Row title="Подсвечивать лучший урон в бою" hint="Бирюзовым цветом">{tg("highlightBest", "Подсвечивать лучший урон")}</Row>
          <Row title="Масштаб по умолчанию">
            <Segmented size="sm" label="Масштаб по умолчанию" value={s.defaultScale} onChange={(v) => set("defaultScale", v)}
              options={[50, 75, 100, 125, 150, 200].map((v) => ({ value: v, label: `${v}%` }))} />
          </Row>
        </Section>
        <Section title="Графики">
          <Row title="Адаптивная шкала" hint="Пределы и шаг по данным игрока">{tg("adaptiveScale", "Адаптивная шкала")}</Row>
          <Row title="Линия среднего урона" hint="Подпись на графике">{tg("showAvgLine", "Линия среднего урона")}</Row>
          <Row title="Анимации интерфейса" hint="160–220 мс">{tg("animations", "Анимации интерфейса")}</Row>
        </Section>
        <Section title="Анализ">
          <Row title="Только игроки клана" hint="Остальные игроки команды скрываются">{tg("onlyClan", "Только игроки клана")}</Row>
        </Section>
        <Section title="Данные и история">
          <Row title="Запоминать загруженные данные"
            hint={storageOk ? "В этом браузере между запусками" : "Хранилище недоступно, данные живут до закрытия вкладки"}>
            {tg("persist", "Запоминать загруженные данные")}
          </Row>
          <Row title="Автосохранение истории" hint="Запись и снимок обновляются после каждой загрузки">{tg("autoSave", "Автосохранение истории")}</Row>
          <Row title="Начинать с чистой статистики" hint="Прошлая сессия уходит в историю">{tg("cleanStart", "Начинать с чистой статистики")}</Row>
          <Row title="В браузере" hint={t("Боёв 7×7: {a} · боёв 15×15: {b} · записей истории: {h}", { a: byMode(7), b: byMode(15), h: history.length })}>{null}</Row>
          <Row title="Управление данными">
            <Button className="w-[132px]" onClick={() => downloadText(`mtanalyzer-${stamp}.json`, JSON.stringify(buildExport(s, replays, history), null, 2), "application/json")}>{t("Экспорт JSON")}</Button>
            <Button className="w-[132px]" onClick={() => downloadText(`mtanalyzer-${stamp}.csv`, analysisToCsv(a, s.showNoResults, s.lang), "text/csv;charset=utf-8")}>{t("Экспорт CSV")}</Button>
            <Button className="w-[132px]" onClick={() => file.current?.click()}>{t("Импорт")}</Button>
            <Button variant="danger" className="w-[132px]" onClick={() => setConfirm(true)} disabled={replays.length === 0 && history.length === 0}>{t("Очистить всё")}</Button>
            <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
          </Row>
        </Section>
      </Card>
      <ConfirmDialog open={confirm} title="Очистить всё?" confirmLabel="Очистить"
        text={t("Будут удалены все сохранённые бои ({r}) и вся история ({h}). Это единственное действие, которое стирает и историю. Вернуть данные можно только повторной загрузкой реплеев или импортом JSON.", { r: replays.length, h: history.length })}
        onCancel={() => setConfirm(false)} onConfirm={() => { clearAll(); setConfirm(false); showToast(t("Всё очищено, включая историю")); }} />
    </>
  );
}
