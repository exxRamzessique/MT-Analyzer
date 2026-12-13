"use client";
import { useEffect, useState } from "react";

export interface BarItem {
  key: string;
  label: string;
  value: number;
  display: string;
}

export function BarList({ items }: { items: BarItem[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <ul className="flex flex-col gap-4">
      {items.map((it, i) => (
        <li key={it.key}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate">{it.label}</span>
            <span className="num font-bold">{it.display}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-raise">
            <div className={`h-2 rounded-full transition-[width] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${i === 0 ? "bg-accent2" : "bg-accent"}`}
              style={{ width: shown ? `${(it.value / max) * 100}%` : "0%", transitionDelay: `${i * 70}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
