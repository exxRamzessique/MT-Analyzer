"use client";
import Link from "next/link";
import { BarList } from "@/components/charts/BarList";
import { DonutChart } from "@/components/charts/DonutChart";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/blocks";
import { Segmented } from "@/components/ui/controls";
import { Icon } from "@/components/ui/icons";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { topPlayers } from "@/lib/stats/aggregate";
import { DASH, fmtInt, fmtPct } from "@/lib/stats/format";
import { entryTitle, lockedMode } from "@/lib/history/model";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { LoadingBlocks, MODE_OPTIONS } from "./shared";

export function OverviewView() {
  const t = useT();
  const hydrated = useStore((s) => s.hydrated);
  const total = useStore((s) => s.replays.length);
  const mode = useStore((s) => s.settings.mode);
  const setSetting = useStore((s) => s.setSetting);
  const replaysAll = useStore((s) => s.replays);
  const lock = lockedMode(replaysAll);
  const showToast = useStore((s) => s.showToast);
  const notice = useStore((s) => s.notice);
  const noticeEntry = useStore((s) => s.history.find((h) => h.id === s.notice?.entryId));
  const dismissNotice = useStore((s) => s.dismissNotice);
  const a = useAnalysis();
  const o = a.overview;
  const empty = o.withResults === 0;
  const known = o.wins + o.losses;

  const kpis = [
    { label: "Реплеев", value: empty ? DASH : String(o.replays), sub: o.noResults ? t("{n} без результатов", { n: o.noResults }) : "загружено" },
    { label: "Игроков", value: empty ? DASH : String(o.players), sub: t("в режиме {m}×{m}", { m: mode }) },
    { label: "Средний урон", value: empty ? DASH : fmtInt(o.avgDamage), sub: "по боям" },
  ];
  const top = topPlayers(a.players, mode);

  return (
    <>
      <PageHeader title="Overview"
        right={<Segmented label="Режим боёв" options={MODE_OPTIONS} value={mode} onChange={(v) => setSetting("mode", v)}
          disabled={lock === null ? [] : MODE_OPTIONS.map((o) => o.value).filter((v) => v !== lock)} disabledHint="Пока в аналитике есть реплеи, формат сменить нельзя" onBlocked={() => showToast(t("Формат нельзя сменить, пока в аналитике есть реплеи. Очистите аналитику или начните новую."))} />} />
      {!hydrated ? <LoadingBlocks /> : (
        <>
          {notice && (
            <div role="status" className="fade-in mb-3 flex items-center gap-3 rounded-lg border border-line bg-card px-4 py-2.5 text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              <p className="min-w-0 flex-1 text-mute">{t("Новая сессия. Прошлая аналитика сохранена в историю как")} «<span className="text-ink">{noticeEntry ? entryTitle(noticeEntry, t.lang) : notice.title}</span>».</p>
              <Link href={`/history?entry=${notice.entryId}`} className="shrink-0 font-bold text-accent">{t("Открыть историю")}</Link>
              <button type="button" aria-label={t("Закрыть уведомление")} onClick={dismissNotice} className="text-mute transition-colors hover:text-ink"><Icon name="close" size={14} /></button>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2.5">
            {kpis.map((k) => <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} muted={k.value === DASH} />)}
          </div>
          {empty ? (
            <div className="mt-3.5">
              <EmptyState
                title={total > 0 && o.replays === 0 ? t("В режиме {m}×{m} данных нет", { m: mode }) : o.replays > 0 ? "Итогов боёв пока нет" : "Данных пока нет"}
                text={total > 0 && o.replays === 0
                  ? t("В браузере есть бои другого режима. Переключите режим или загрузите реплеи {m}×{m}.", { m: mode })
                  : o.replays > 0 ? "Реплеи загружены, но итогов боя в них нет. Досмотрите реплей до конца и сохраните заново."
                  : notice ? "Каждая сессия начинается с чистой статистики. Загрузите реплеи, чтобы собрать новую аналитику." : "Загрузите реплеи, и здесь появятся результаты боёв, средний урон и лучшие игроки."} />
            </div>
          ) : (
            <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[1.45fr_1fr]">
              <Card className="p-4">
                <h2 className="text-[13px] font-bold">{t("Результаты боёв")}</h2>
                {known === 0 ? (
                  <p className="py-16 text-center text-xs text-mute">{t("В реплеях не удалось определить победителей.")}</p>
                ) : (
                  <div className="mt-3 grid items-center gap-6 sm:grid-cols-[220px_1fr]">
                    <DonutChart wins={o.wins} losses={o.losses} centerTop={fmtPct(o.winrate)} centerBottom={`${o.wins} / ${known}`} />
                    <div className="flex flex-col gap-5">
                      <div>
                        <p className="text-[11px] text-mute"><span className="text-win">●</span> {t("Победы")}</p>
                        <p className="num text-lg font-bold text-win">{o.wins} ({fmtPct(o.wins / known)})</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-mute"><span className="text-loss">●</span> {t("Поражения")}</p>
                        <p className="num text-lg font-bold text-loss">{o.losses} ({fmtPct(o.losses / known)})</p>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
              <Card className="p-4">
                <h2 className="mb-4 text-[13px] font-bold">{t("Топ-{n} по среднему урону", { n: mode === 7 ? 3 : 5 })} · {mode}×{mode}</h2>
                <BarList items={top.map((p) => ({ key: p.key, label: p.name, value: p.avgDamage ?? 0, display: fmtInt(p.avgDamage) }))} />
              </Card>
            </div>
          )}
        </>
      )}
    </>
  );
}
