"use client";
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { plural, tr, trReason, type Lang } from "./i18n-core";

export { LANGS, LOCALE, plural, tr, trReason, type Lang } from "./i18n-core";

export interface T {
  (ru: string, vars?: Record<string, string | number>): string;
  lang: Lang;
  plural: (n: number, word: Parameters<typeof plural>[2]) => string;
  reason: (reason: string) => string;
}

/** Хук перевода: t("русский текст", { подстановки }). */
export function useT(): T {
  const lang = useStore((s) => s.settings.lang);
  return useMemo(() => makeT(lang), [lang]);
}

export function makeT(lang: Lang): T {
  const fn = (ru: string, vars?: Record<string, string | number>) => tr(lang, ru, vars);
  return Object.assign(fn, {
    lang,
    plural: (n: number, word: Parameters<typeof plural>[2]) => plural(lang, n, word),
    reason: (reason: string) => trReason(lang, reason),
  });
}
