"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";

export default function NotFound() {
  const t = useT();
  return (
    <div className="grid place-items-center py-24 text-center">
      <div>
        <h1 className="text-xl font-bold">{t("Страница не найдена")}</h1>
        <p className="mt-2 text-xs text-mute">{t("Такого адреса в MTANALYZER нет.")}</p>
        <Link href="/" className="mt-5 inline-flex rounded-md bg-accent px-4 py-2 text-xs font-bold text-on-accent">{t("На главную")}</Link>
      </div>
    </div>
  );
}
