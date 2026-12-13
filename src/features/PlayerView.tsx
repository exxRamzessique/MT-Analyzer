"use client";
import Link from "next/link";
import { useState } from "react";
import { PlayerChart } from "@/components/charts/PlayerChart";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/blocks";
import { Icon } from "@/components/ui/icons";
import type { PlayerBattle } from "@/lib/stats/aggregate";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { DASH, fmtInt } from "@/lib/stats/format";
import { useStore } from "@/lib/store";
import { LoadingBlocks } from "./shared";
import { useT } from "@/lib/i18n";

const RESULT = { win: ["Победа", "text-win"], loss: ["Поражение", "text-loss"], unknown: [DASH, "text-mute"] } as const;

export function PlayerView() {
  const t = useT();
  const url = useUrlState();
  const key = url.get("name");
  const back = url.get("back");
  const hydrated = useStore((s) => s.hydrated);
  const adaptive = useStore((s) => s.settings.adaptiveScale);
  const showAvg = useStore((s) => s.settings.showAvgLine);
  const a = useAnalysis();
  const [selected, setSelected] = useState<string | null>(null);
  const [last, setLast] = useState<PlayerBattle | null>(null);
  const player = a.players.find((p) => p.key === key);
  const backHref = back ? `/players?${back}` : "/players";

  const backLink = (
    <Link href={backHref} className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-[11px] font-bold hover:border-accent">
      <Icon name="back" size={14} className="text-accent" /> {t("Игроки")}
    </Link>
  );

  if (!hydrated) return <LoadingBlocks />;
  if (!player) {
    return (
      <>
        <PageHeader title="Игрок не найден" left={backLink} />
        <EmptyState title="Игрок не найден" text="Возможно, бои игрока были удалены или выбран другой режим 7×7 / 15×15." action={false} />
      </>
    );
  }
  const sel = player.entries.find((e) => e.replayId === selected) ?? null;
  // последняя выбранная точка остаётся в карточке, пока она уезжает, поэтому закрытие тоже плавное
  if (sel && last?.replayId !== sel.replayId) setLast(sel);
  const shown = sel ?? last;

  return (
    <>
      <PageHeader title={player.name} left={backLink}
        right={
          <div className="grid grid-cols-2 gap-2">
            <StatCard label="Средний урон" value={fmtInt(player.avgDamage)} />
            <StatCard label="Количество боёв" value={String(player.battles)} />
          </div>
        } />
      <div className="grid gap-3.5 lg:grid-cols-[1fr_260px]">
        <Card className="p-3">
          <PlayerChart entries={player.entries} average={player.avgDamage} selectedId={selected} onSelect={setSelected}
            adaptive={adaptive} showAvg={showAvg} />
        </Card>
        <div className="grid self-start">
          <aside aria-hidden={!!sel}
            className={`col-start-1 row-start-1 self-start rounded-xl border border-dashed border-line p-4 text-[11px] text-mute transition-opacity duration-500 ${sel ? "pointer-events-none opacity-0" : "opacity-100"}`}>
            {t("Выберите точку на графике, чтобы увидеть карту, танк, урон и результат боя.")}
          </aside>
          <aside aria-label={t("Карточка боя")} inert={!sel}
            className={`col-start-1 row-start-1 self-start rounded-xl border border-accent bg-card p-4 transition-[opacity,transform] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${sel ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-8 opacity-0"}`}>
            {shown && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-[13px] font-bold">{t("Бой")}</h2>
                  <button type="button" aria-label={t("Закрыть карточку")} onClick={() => setSelected(null)} className="text-mute hover:text-ink">
                    <Icon name="close" size={16} />
                  </button>
                </div>
                <dl className="mt-4 flex flex-col gap-4">
                  {[
                    ["Карта", shown.map, ""], ["Танк", shown.tank, ""], ["Урон", fmtInt(shown.damage), "num"],
                    ["Дата", shown.dateTime || DASH, "num"], ["Результат", RESULT[shown.result][0], RESULT[shown.result][1]],
                  ].map(([k, v, cls]) => (
                    <div key={k}>
                      <dt className="text-[10px] text-mute">{t(k)}</dt>
                      <dd className={`text-[15px] font-bold ${cls}`}>{t(v)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
