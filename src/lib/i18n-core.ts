import type { Settings } from "@/lib/replay/types";
import { EN, UK } from "./i18n-dict";

export type Lang = Settings["lang"];

export const LANGS: { value: Lang; label: string }[] = [
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
  { value: "uk", label: "Українська" },
];

/** Локаль для дат и чисел. */
export const LOCALE: Record<Lang, string> = { ru: "ru-RU", en: "en-GB", uk: "uk-UA" };

/** Ключ перевода — русский текст. Нет перевода: показываем русский. Подстановки: {name}. */
export function tr(lang: Lang, ru: string, vars?: Record<string, string | number>): string {
  const table = lang === "en" ? EN : lang === "uk" ? UK : null;
  let out = table?.[ru] ?? ru;
  for (const [k, v] of Object.entries(vars ?? {})) out = out.split(`{${k}}`).join(String(v));
  return out;
}

const PL = {
  "файл": { ru: ["файл", "файла", "файлов"], en: ["file", "files"], uk: ["файл", "файли", "файлів"] },
  "запись": { ru: ["запись", "записи", "записей"], en: ["entry", "entries"], uk: ["запис", "записи", "записів"] },
  "реплей": { ru: ["реплей", "реплея", "реплеев"], en: ["replay", "replays"], uk: ["реплей", "реплеї", "реплеїв"] },
  "игрок": { ru: ["игрок", "игрока", "игроков"], en: ["player", "players"], uk: ["гравець", "гравці", "гравців"] },
} as const;

/** «5 реплеев», «1 replay», «2 реплеї»: число и слово в нужной форме. */
export function plural(lang: Lang, n: number, word: keyof typeof PL): string {
  const f = PL[word][lang];
  const m10 = n % 10, m100 = n % 100;
  if (lang === "en") return `${n} ${n === 1 ? f[0] : f[1]}`;
  const i = m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? 1 : 2;
  return `${n} ${f[i]}`;
}

/** Причины отклонения приходят из разбора уже готовой русской строкой, часть из них с числами. */
export function trReason(lang: Lang, reason: string): string {
  const m = /^Реплей (\d+)×\d+, выбран режим (\d+)×\d+$/.exec(reason);
  if (m) return tr(lang, "Реплей {a}×{a}, выбран режим {b}×{b}", { a: m[1], b: m[2] });
  return tr(lang, reason);
}
