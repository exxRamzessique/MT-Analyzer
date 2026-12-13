"use client";
import { useMemo, useState } from "react";
import { Card, PageHeader } from "@/components/ui/blocks";
import { MultiSelect, Segmented, Select } from "@/components/ui/controls";
import { Icon } from "@/components/ui/icons";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { DASH, fmtInt, fmtPct } from "@/lib/stats/format";
import { DataGate } from "./shared";
import { useT } from "@/lib/i18n";

type Tab = "maps" | "vehicles";
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

function Bar({ value, tone }: { value: number; tone: string }) {
  return (
    <span className="h-2 rounded-full bg-raise">
      <span className={`block h-2 rounded-full transition-[width] duration-700 ${EASE} ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </span>
  );
}

export function MapsView() {
  const t = useT();
  const url = useUrlState();
  const tab: Tab = url.get("tab") === "vehicles" ? "vehicles" : "maps";
  const picked = url.get("f") ? url.get("f").split("|") : [];
  const sort = url.get("sort");
  const a = useAnalysis();
  const [open, setOpen] = useState(false);
  const filtered = picked.length > 0 || sort !== "";

  const maps = useMemo(() => {
    const f = a.maps.filter((m) => picked.length === 0 || picked.includes(m.map));
    return sort === "winrate" ? [...f].sort((x, y) => (y.winrate ?? -1) - (x.winrate ?? -1)) : f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.maps, url.raw]);
  const vehicles = useMemo(() => {
    const f = a.vehicles.filter((v) => picked.length === 0 || picked.includes(v.tank));
    if (sort === "avg") return [...f].sort((x, y) => (y.avgDamage ?? -1) - (x.avgDamage ?? -1));
    if (sort === "survival") return [...f].sort((x, y) => (y.survival ?? -1) - (x.survival ?? -1));
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.vehicles, url.raw]);
  const filterOptions = (tab === "maps" ? a.maps.map((m) => m.map) : a.vehicles.map((v) => v.tank)).map((n) => ({ value: n, label: n }));
  const maxAvg = Math.max(1, ...a.vehicles.map((v) => v.avgDamage ?? 0));

  const sortOptions = tab === "maps"
    ? [{ value: "", label: "Сортировка: боёв" }, { value: "winrate", label: "Сортировка: винрейт" }]
    : [{ value: "", label: "Сортировка: боёв" }, { value: "avg", label: "Сортировка: урон" }, { value: "survival", label: "Сортировка: выживаемость" }];

  const mapsPanel = (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-[28px_minmax(0,1fr)_70px_72px_96px_minmax(120px,1.2fr)] items-center gap-3 border-b border-line px-4 py-2">
        <span className="caps">#</span><span className="caps">{t("Карта")}</span><span className="caps text-right">{t("Боёв")}</span>
        <span className="caps text-right">{t("Винрейт")}</span><span className="caps" /><span />
      </div>
      {maps.length === 0 && <p className="px-4 py-10 text-center text-xs text-mute">{t("Ничего не найдено.")}</p>}
      {maps.map((m, i) => (
        <div key={m.map} className="grid grid-cols-[28px_minmax(0,1fr)_70px_72px_96px_minmax(120px,1.2fr)] items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
          <span className="num text-[11px] font-bold text-mute">{i + 1}</span>
          <span className="truncate font-bold">{t(m.map)}</span>
          <span className="num text-right">{m.battles}</span>
          <span className={`num text-right text-sm font-bold ${m.winrate === null ? "text-mute" : m.winrate >= 0.5 ? "text-win" : "text-loss"}`}>{fmtPct(m.winrate)}</span>
          <span className="num text-[11px] text-mute">{m.known ? `(${m.wins} / ${m.known})` : DASH}</span>
          <Bar value={m.winrate ?? 0} tone={m.winrate !== null && m.winrate < 0.5 ? "bg-loss" : "bg-win"} />
        </div>
      ))}
    </Card>
  );

  const vehiclesPanel = (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-[28px_minmax(0,1fr)_64px_minmax(150px,1.2fr)_minmax(150px,1.2fr)] items-center gap-3 border-b border-line px-4 py-2">
        <span className="caps">#</span><span className="caps">{t("Танк")}</span><span className="caps text-right">{t("Боёв")}</span>
        <span className="caps">{t("Средний урон")}</span><span className="caps">{t("Выживаемость")}</span>
      </div>
      {vehicles.length === 0 && <p className="px-4 py-10 text-center text-xs text-mute">{t("Ничего не найдено.")}</p>}
      {vehicles.map((v, i) => (
        <div key={v.tank} className="grid grid-cols-[28px_minmax(0,1fr)_64px_minmax(150px,1.2fr)_minmax(150px,1.2fr)] items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
          <span className="num text-[11px] font-bold text-mute">{i + 1}</span>
          <span className="truncate font-bold">{v.tank}</span>
          <span className="num text-right">{v.battles}</span>
          <span className="grid grid-cols-[64px_1fr] items-center gap-2">
            <span className="num text-right font-bold">{fmtInt(v.avgDamage)}</span><Bar value={(v.avgDamage ?? 0) / maxAvg} tone="bg-accent" />
          </span>
          <span className="grid grid-cols-[48px_1fr] items-center gap-2">
            <span className="num text-right font-bold text-accent2">{fmtPct(v.survival)}</span><Bar value={v.survival ?? 0} tone="bg-accent2" />
          </span>
        </div>
      ))}
    </Card>
  );

  const activeIndex = tab === "maps" ? 0 : 1;

  return (
    <>
      <PageHeader title="Maps & Vehicles" />
      <DataGate emptyTitle="Карт и техники пока нет" emptyText="Карты с винрейтом и техника с уроном и выживаемостью появятся после загрузки реплеев.">
        <div className="mb-3 flex items-center">
          <Segmented label="Раздел" value={tab} onChange={(v) => url.set({ tab: v === "maps" ? null : v, sort: null, f: null })}
            options={[{ value: "maps", label: t("Карты") }, { value: "vehicles", label: t("Техника") }]} />
          {/* фильтр выезжает справа налево из иконки: ширина растёт, содержимое прижато к правому краю */}
          <div className="ml-auto flex min-w-0 items-center">
            <div className={`min-w-0 overflow-hidden rounded-xl transition-[width,opacity] duration-[550ms] ${EASE}`}
              style={{ width: open ? 440 : 0, opacity: open ? 1 : 0 }} aria-hidden={!open} inert={!open}>
              <div className="flex w-[440px] items-center justify-end gap-2 pr-2">
                <MultiSelect searchable className="w-[200px] shrink-0 !rounded-xl" label={tab === "maps" ? "Карты" : "Техника"} value={picked}
                  onChange={(v) => url.set({ f: v.join("|") })} options={filterOptions} />
                <Select label="Сортировка" value={sort} onChange={(v) => url.set({ sort: v })} options={sortOptions} className="w-[210px] shrink-0 !rounded-xl" />
              </div>
            </div>
            <button type="button" aria-label={t("Фильтр и сортировка")} aria-expanded={open} onClick={() => setOpen((o) => !o)}
              className={`relative grid h-[34px] w-9 shrink-0 place-items-center rounded-xl border border-line transition-colors duration-300 ${open ? "bg-raise text-accent" : "bg-card text-mute hover:text-ink"}`}>
              <Icon name="filter" size={16} />
              {filtered && !open && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent" />}
            </button>
          </div>
        </div>

        {/* карты и техника плавно «ездят» влево и вправо */}
        <div className="overflow-hidden">
          <div className="grid">
            {([mapsPanel, vehiclesPanel] as const).map((panel, i) => (
              <div key={i} inert={i !== activeIndex} aria-hidden={i !== activeIndex}
                className={`col-start-1 row-start-1 self-start transition-[transform,opacity] duration-[550ms] ${EASE}`}
                style={{ transform: `translateX(${(i - activeIndex) * 104}%)`, opacity: i === activeIndex ? 1 : 0 }}>
                {panel}
              </div>
            ))}
          </div>
        </div>
      </DataGate>
    </>
  );
}
