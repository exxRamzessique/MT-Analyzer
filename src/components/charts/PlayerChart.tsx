"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmtInt } from "@/lib/stats/format";
import type { PlayerBattle } from "@/lib/stats/aggregate";
import { niceScale } from "./niceScale";
import { useT } from "@/lib/i18n";

const M = { left: 54, right: 16, top: 34, bottom: 30 };
const HEIGHT = 320;

export function PlayerChart({
  entries, average, selectedId, onSelect, adaptive, showAvg,
}: {
  entries: PlayerBattle[];
  average: number | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  adaptive: boolean;
  showAvg: boolean;
}) {
  const t = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [cursor, setCursor] = useState<number | null>(null);
  const [avgX, setAvgX] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(320, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // по порядку боёв: от старых к новым, пропуски урона на графике не рисуем
  const pts = useMemo(() => [...entries].reverse().filter((e) => e.damage !== null), [entries]);
  const scale = useMemo(() => {
    const vals = pts.map((p) => p.damage as number);
    if (!vals.length) return { lo: 0, hi: 1, ticks: [0, 1] };
    const max = Math.max(...vals);
    return adaptive ? niceScale(Math.min(...vals), max) : { ...niceScale(0, max), lo: 0, ticks: niceScale(0, max).ticks.filter((t) => t >= 0) };
  }, [pts, adaptive]);

  const iw = width - M.left - M.right;
  const ih = HEIGHT - M.top - M.bottom;
  const px = (i: number) => M.left + (pts.length === 1 ? iw / 2 : (i * iw) / (pts.length - 1));
  const py = (v: number) => M.top + ih - ((v - scale.lo) / (scale.hi - scale.lo)) * ih;

  const onKey = (e: React.KeyboardEvent) => {
    if (!pts.length) return;
    if (e.key === "ArrowRight") { e.preventDefault(); setCursor((c) => Math.min(pts.length - 1, (c ?? -1) + 1)); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setCursor((c) => Math.max(0, (c ?? pts.length) - 1)); }
    else if (e.key === "Enter" && cursor !== null) { e.preventDefault(); onSelect(pts[cursor].replayId); }
    else if (e.key === "Escape") onSelect(null);
  };

  const tip = cursor !== null ? pts[cursor] : null;
  const tipX = cursor !== null ? px(cursor) : 0;
  const tipY = tip ? py(tip.damage as number) : 0;

  return (
    <div ref={wrap} className="relative" tabIndex={0} onKeyDown={onKey} onBlur={() => setCursor(null)}
      aria-label={t("График урона по боям, {n} точек. Стрелки переключают бои, Enter открывает карточку", { n: pts.length })}>
      <svg width={width} height={HEIGHT} role="img" aria-hidden="true" className="block">
        {scale.ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={py(t)} y2={py(t)} stroke="var(--mute)" strokeOpacity={0.28} strokeWidth={1} />
            <text x={M.left - 8} y={py(t) + 3} textAnchor="end" fontSize={9} className="num" fill="var(--mute)">{fmtInt(t)}</text>
          </g>
        ))}
        {pts.length > 1 && (
          <polyline fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round"
            points={pts.map((p, i) => `${px(i)},${py(p.damage as number)}`).join(" ")} />
        )}
        {showAvg && average !== null && (
          <g>
            <line x1={M.left} x2={width - M.right} y1={py(average)} y2={py(average)} stroke="var(--accent2)" strokeWidth={1.5} />
            {/* невидимая толстая линия: цифра среднего появляется только при наведении */}
            <line x1={M.left} x2={width - M.right} y1={py(average)} y2={py(average)} stroke="transparent" strokeWidth={18}
              style={{ cursor: "crosshair" }}
              onMouseMove={(e) => setAvgX(e.clientX - (wrap.current?.getBoundingClientRect().left ?? 0))}
              onMouseLeave={() => setAvgX(null)} />
          </g>
        )}
        {pts.map((p, i) => {
          const sel = p.replayId === selectedId;
          const hov = i === cursor;
          return (
            <g key={p.replayId} onMouseEnter={() => setCursor(i)} onMouseLeave={() => setCursor(null)}
              onClick={() => onSelect(sel ? null : p.replayId)} style={{ cursor: "pointer" }}>
              <circle cx={px(i)} cy={py(p.damage as number)} r={12} fill="transparent" />
              <circle cx={px(i)} cy={py(p.damage as number)} r={sel || hov ? 7 : 4}
                fill={hov && !sel ? "var(--accent2)" : "var(--accent)"} stroke={sel ? "var(--ink)" : "none"} strokeWidth={2}
                style={{ transition: "r 120ms" }} />
            </g>
          );
        })}
        {showAvg && average !== null && (
          <g style={{ opacity: avgX !== null ? 1 : 0, transition: "opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)", pointerEvents: "none" }}>
            <rect x={Math.min(Math.max((avgX ?? 0) - 52, M.left), width - M.right - 104)} y={py(average) - 30} width={104} height={22} rx={6}
              fill="var(--card)" stroke="var(--accent2)" />
            <text x={Math.min(Math.max((avgX ?? 0) - 52, M.left), width - M.right - 104) + 52} y={py(average) - 15} textAnchor="middle"
              fontSize={10} fontWeight={700} fill="var(--accent2)" className="num">{t("среднее")} {fmtInt(average)}</text>
          </g>
        )}
        <text x={M.left + iw / 2} y={HEIGHT - 8} textAnchor="middle" fontSize={9} fill="var(--mute)">{t("Бои по порядку")} · {pts.length}</text>
      </svg>
      {tip && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-line bg-raise px-2.5 py-1.5 text-center shadow-[0_8px_24px_rgb(0_0_0/.35)]"
          style={{ left: Math.min(Math.max(tipX, 70), width - 70), top: Math.max(0, tipY - 56) }}>
          <p className="num text-[11px] font-bold">{tip.tank} · {fmtInt(tip.damage)}</p>
          <p className="text-[10px] text-mute">{t(tip.map)}</p>
        </div>
      )}
      <table className="sr-only">
        <caption>{t("Урон по боям")}{average !== null ? `, ${t("среднее")} ${average}` : ""}</caption>
        <thead><tr><th>{t("Дата")}</th><th>{t("Карта")}</th><th>{t("Танк")}</th><th>{t("Урон")}</th></tr></thead>
        <tbody>{pts.map((p) => <tr key={p.replayId}><td>{p.dateTime}</td><td>{t(p.map)}</td><td>{p.tank}</td><td>{p.damage}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
