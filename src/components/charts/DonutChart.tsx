"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

export function DonutChart({
  wins, losses, centerTop, centerBottom,
}: { wins: number; losses: number; centerTop: string; centerBottom: string }) {
  const t = useT();
  const r = 84;
  const c = 2 * Math.PI * r;
  const total = wins + losses;
  const winLen = total ? (c * wins) / total : 0;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[220px]">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" role="img"
        aria-label={total ? t("Победы {w}, поражения {l}", { w: wins, l: losses }) : t("Нет данных о результатах боёв")}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
        {total > 0 && (
          <>
            <circle cx="100" cy="100" r={r} fill="none" stroke="var(--loss)" strokeWidth="12" />
            <circle cx="100" cy="100" r={r} fill="none" stroke="var(--win)" strokeWidth="12"
              strokeDasharray={`${shown ? winLen : 0} ${c - (shown ? winLen : 0)}`}
              style={{ transition: "stroke-dasharray 1s cubic-bezier(0.22, 1, 0.36, 1)" }} />
          </>
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="num text-[34px] font-bold leading-none">{centerTop}</p>
          <p className="num mt-1 text-[11px] text-mute">{centerBottom}</p>
        </div>
      </div>
    </div>
  );
}
