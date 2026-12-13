"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Card, PageHeader } from "@/components/ui/blocks";
import { Icon } from "@/components/ui/icons";
import { SearchField, Select } from "@/components/ui/controls";
import { useAnalysis } from "@/lib/hooks/useAnalysis";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { DASH, fmtInt } from "@/lib/stats/format";
import { DataGate } from "./shared";
import { useT } from "@/lib/i18n";

const SORTS = [
  { value: "avg", label: "Сортировка: средний урон" },
  { value: "battles", label: "Сортировка: боёв" },
  { value: "name", label: "Сортировка: ник" },
];
const COLS = "grid-cols-[28px_minmax(0,1.4fr)_80px_64px_92px_minmax(110px,1.2fr)_40px]";

export function PlayersView() {
  const t = useT();
  const url = useUrlState();
  const q = url.get("q");
  const sort = url.get("sort", "avg");
  const a = useAnalysis();

  const list = useMemo(() => {
    const f = a.players.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === "battles") return [...f].sort((x, y) => y.battles - x.battles || x.name.localeCompare(y.name, "ru"));
    if (sort === "name") return [...f].sort((x, y) => x.name.localeCompare(y.name, "ru"));
    return f;
  }, [a.players, q, sort]);
  const max = Math.max(1, ...a.players.map((p) => p.avgDamage ?? 0));

  return (
    <>
      <PageHeader title="Players" />
      <DataGate emptyTitle="Игроков пока нет" emptyText="Список появится после загрузки реплеев: у каждого игрока будет свой график боёв.">
        <div className="mb-3 flex items-center gap-2">
          <SearchField className="w-full max-w-[340px]" value={q} onChange={(v) => url.set({ q: v })} placeholder="Поиск игрока" />
          <Select label="Сортировка" value={sort} onChange={(v) => url.set({ sort: v === "avg" ? null : v })} options={SORTS} className="w-[230px]" />
          <span className="ml-auto text-xs text-mute">{t.plural(list.length, "игрок")}</span>
        </div>
        <Card className="overflow-hidden">
          <div className={`grid ${COLS} items-center gap-3 border-b border-line px-4 py-2`}>
            <span className="caps">#</span><span className="caps">{t("Игрок")}</span><span className="caps">{t("Клан")}</span>
            <span className="caps text-right">{t("Боёв")}</span><span className="caps text-right">{t("Ср. урон")}</span><span className="caps" /><span />
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-mute">{t("Никого не нашли. Попробуйте изменить запрос.")}</p>
          ) : (
            <ul>
              {list.map((p, i) => {
                const href = `/player?${new URLSearchParams({ name: p.key, ...(url.raw ? { back: url.raw } : {}) }).toString()}`;
                return (
                  <li key={p.key} className="border-b border-line last:border-b-0">
                    <Link href={href} aria-label={t("График игрока {name}", { name: p.name })}
                      className={`group grid ${COLS} items-center gap-3 px-4 py-2.5`}>
                      <span className={`num text-[11px] font-bold ${i < 3 && sort === "avg" ? "text-accent" : "text-mute"}`}>{i + 1}</span>
                      <span className="truncate font-bold">{p.name}</span>
                      <span className="text-[11px] text-mute">{p.clan ? `[${p.clan}]` : DASH}</span>
                      <span className="num text-right">{p.battles}</span>
                      <span className="num text-right font-bold">{fmtInt(p.avgDamage)}</span>
                      <span className="h-2 rounded-full bg-raise">
                        <span className="block h-2 rounded-full bg-accent" style={{ width: `${((p.avgDamage ?? 0) / max) * 100}%` }} />
                      </span>
                      <span className="grid h-[34px] w-[34px] place-items-center rounded-lg border border-line bg-raise text-mute transition-[color,transform] duration-300 group-hover:scale-105 group-hover:text-accent">
                        <Icon name="chart" size={16} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </DataGate>
    </>
  );
}
