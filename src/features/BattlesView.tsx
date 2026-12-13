"use client";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/blocks";
import { ConfirmDialog, MultiSelect, SearchField, Slider } from "@/components/ui/controls";
import { Icon } from "@/components/ui/icons";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { useUrlState } from "@/lib/hooks/useUrlState";
import type { Column } from "@/lib/stats/aggregate";
import { DASH, fmtInt } from "@/lib/stats/format";
import { useStore } from "@/lib/store";
import { DataGate } from "./shared";
import { useT } from "@/lib/i18n";

const SEP = "|";
const list = (v: string) => (v ? v.split(SEP) : []);
const tone = (r: Column["result"]) => (r === "win" ? "--win" : r === "loss" ? "--loss" : null);
/** Едва заметная подкраска столбца: победа тянет к зелёному, поражение к красному, остальное остаётся цветом темы. */
const tint = (r: Column["result"], base: string, amount: "--tint-td" | "--tint-th") => {
  const t = tone(r);
  return t ? { backgroundColor: `color-mix(in srgb, var(${t}) var(${amount}), var(${base}))` } : undefined;
};

export function BattlesView() {
  const t = useT();
  const url = useUrlState();
  const q = url.get("q");
  const fPlayers = list(url.get("player"));
  const fMaps = list(url.get("map"));
  const fTanks = list(url.get("tank"));
  const s = useStore((st) => st.settings);
  const removeReplay = useStore((st) => st.removeReplay);
  const showToast = useStore((st) => st.showToast);
  const a = useAnalysis();
  const [scaleOpen, setScaleOpen] = useState(false);
  const [scale, setScale] = useState<number>(s.defaultScale);
  const [del, setDel] = useState<Column | null>(null);

  const columns = useMemo(
    () => a.columns.filter((c) => (c.hasResults || s.showNoResults) && (fMaps.length === 0 || fMaps.includes(c.map))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [a.columns, s.showNoResults, url.raw],
  );
  const rows = useMemo(() => {
    const lq = q.trim().toLowerCase();
    return a.players
      .filter((p) => (fPlayers.length === 0 || fPlayers.includes(p.key)) && p.name.toLowerCase().includes(lq))
      .filter((p) => fTanks.length === 0 || p.entries.some((e) => fTanks.includes(e.tank)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.players, q, url.raw]);
  const shownColumns = useMemo(
    () => (fTanks.length ? columns.filter((c) => rows.some((p) => p.entries.some((e) => e.replayId === c.replayId && fTanks.includes(e.tank)))) : columns),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns, rows, url.raw],
  );
  const best = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of shownColumns) {
      const vals = rows.flatMap((p) => p.entries.filter((e) => e.replayId === c.replayId && e.damage !== null).map((e) => e.damage as number));
      if (vals.length) m.set(c.replayId, Math.max(...vals));
    }
    return m;
  }, [shownColumns, rows]);

  const mapOptions = [...new Set(a.columns.map((c) => c.map))].sort().map((m) => ({ value: m, label: m }));
  const playerOptions = a.players.map((p) => ({ value: p.key, label: p.name }));
  const tankOptions = a.vehicles.map((v) => ({ value: v.tank, label: v.tank }));
  const pad = s.density === "compact" ? "py-[0.3em]" : "py-[0.55em]";

  return (
    <>
      <PageHeader title="Таблица боёв" />
      <DataGate emptyTitle="Боёв пока нет" emptyText="В таблице игроки будут в строках, карты в столбцах, а в ячейках танк и урон.">
        <div className="mb-3 flex items-center gap-2">
          <SearchField className="min-w-[96px] flex-1" value={q} onChange={(v) => url.set({ q: v })} placeholder="Поиск игрока" />
          <MultiSelect label="Игрок" value={fPlayers} onChange={(v) => url.set({ player: v.join(SEP) })} options={playerOptions} className="w-[120px] shrink basis-[120px]" />
          <MultiSelect label="Карта" value={fMaps} onChange={(v) => url.set({ map: v.join(SEP) })} options={mapOptions} className="w-[120px] shrink basis-[120px]" />
          <MultiSelect label="Танк" value={fTanks} onChange={(v) => url.set({ tank: v.join(SEP) })} options={tankOptions} className="w-[120px] shrink basis-[120px]" />
          {/* панель масштаба выезжает справа налево: ширина растёт, содержимое прижато к кнопке */}
          <div className="flex shrink-0 justify-end overflow-hidden rounded-xl transition-[width,opacity] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: scaleOpen ? 316 : 0, opacity: scaleOpen ? 1 : 0 }} aria-hidden={!scaleOpen} inert={!scaleOpen}>
            <div className="flex h-[34px] w-[308px] shrink-0 items-center gap-3 whitespace-nowrap rounded-xl border border-line bg-card px-3.5">
              <span className="text-[10px] text-mute">{t("Масштаб")}</span>
              <Slider min={50} max={200} step={5} value={scale} onChange={setScale} label="Масштаб таблицы" disabled={!scaleOpen} className="flex-1" />
              <span className="num w-10 text-right text-[11px] font-bold text-accent">{scale}%</span>
              <button type="button" aria-label={t("Сбросить масштаб")} tabIndex={scaleOpen ? 0 : -1} onClick={() => setScale(s.defaultScale)}
                className="text-mute transition-colors hover:text-accent">
                <Icon name="reset" size={14} />
              </button>
            </div>
          </div>
          <button type="button" aria-label={t("Масштаб таблицы")} aria-expanded={scaleOpen} onClick={() => setScaleOpen((o) => !o)}
            className={`grid h-[34px] w-9 shrink-0 place-items-center rounded-xl border transition-colors duration-300 ${scaleOpen ? "border-line bg-raise text-accent" : "border-line bg-card text-mute hover:text-ink"}`}>
            <Icon name="zoom" size={16} />
          </button>
        </div>

        <div className="fancy-scroll overflow-x-auto rounded-lg border border-line bg-card transition-[font-size] duration-300" style={{ fontSize: `${(13 * scale) / 100}px` }}>
          <table className="w-full border-separate border-spacing-0 text-[1em]">
            <thead>
              <tr>
                <th className="caps sticky left-0 z-20 w-[11em] min-w-[11em] border-b border-line bg-raise px-[1em] py-[0.7em] text-left shadow-[6px_0_8px_-4px_rgb(0_0_0/.45)]">{t("Игрок")}</th>
                {shownColumns.map((c) => (
                  <th key={c.replayId} style={tint(c.result, "--raise", "--tint-th")}
                    className="relative min-w-[10em] border-b border-line bg-raise px-[2em] py-[0.6em] text-center align-top font-normal">
                    <button type="button" aria-label={`${t("Удалить бой")} ${t(c.map)} ${c.dateTime}`} title={t("Удалить бой")} onClick={() => setDel(c)}
                      className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded text-mute transition-colors hover:bg-loss hover:text-white focus-visible:bg-loss focus-visible:text-white">
                      <Icon name="close" size={12} />
                    </button>
                    <p className="text-[1em] font-bold">{t(c.map)}</p>
                    <p className="num text-[0.75em] text-mute">{c.dateTime ? c.dateTime.slice(0, 16) : DASH}</p>
                    {c.hasResults
                      ? s.showOpponentClan && c.opponentClan && <p className="text-[0.75em] font-bold text-accent2">{t("против")} [{c.opponentClan}]</p>
                      : <p className="text-[0.75em] text-mute">{t("нет итогов")}</p>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.key} className="group">
                  <th scope="row" className={`sticky left-0 z-10 border-b border-line bg-card px-[1em] ${pad} text-left font-bold shadow-[6px_0_8px_-4px_rgb(0_0_0/.45)]`}>
                    {p.name}
                  </th>
                  {shownColumns.map((c) => {
                    const e = p.entries.find((x) => x.replayId === c.replayId && (fTanks.length === 0 || fTanks.includes(x.tank)));
                    const isBest = s.highlightBest && e && e.damage !== null && e.damage === best.get(c.replayId);
                    return (
                      <td key={c.replayId} style={tint(c.result, "--card", "--tint-td")} className={`border-b border-line px-[1em] ${pad} text-center`}>
                        {e && e.damage !== null ? (
                          <>
                            <p className="text-[0.7em] leading-tight text-mute">{e.tank}</p>
                            <p className={`num text-[1.05em] font-bold ${isBest ? "text-accent" : ""}`}>{fmtInt(e.damage)}</p>
                          </>
                        ) : <span className="text-mute">{DASH}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={shownColumns.length + 1} className="px-4 py-10 text-center text-xs text-mute">{t("Нет игроков под выбранные фильтры.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-mute">
          <span>{t("Строки: игроки. Столбцы: бои по картам, в ячейке танк и урон. Бирюзовым выделен лучший урон в бою, «—» значит, что игрока не было или урон неизвестен.")}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "color-mix(in srgb, var(--win) calc(var(--tint-td) * 4), var(--card))" }} />{t("победа")}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "color-mix(in srgb, var(--loss) calc(var(--tint-td) * 4), var(--card))" }} />{t("поражение")}</span>
        </p>
      </DataGate>

      <ConfirmDialog open={del !== null} title="Удалить бой?" confirmLabel="Удалить"
        text={del && <>{t("Бой")} «{t(del.map)}{del.dateTime ? ` · ${del.dateTime.slice(0, 16)}` : ""}» {t("пропадёт из таблицы. Чтобы вернуть его, реплей придётся загрузить заново.")}</>}
        onCancel={() => setDel(null)}
        onConfirm={() => { if (del) { removeReplay(del.replayId); showToast(t("Бой удалён")); } setDel(null); }} />
    </>
  );
}
