import type { ImportStatus, Mode, Settings, StoredReplay } from "@/lib/replay/types";
import { buildAnalysis } from "@/lib/stats/aggregate";
import { LOCALE, tr, type Lang } from "@/lib/i18n-core";

/** Игрок в снимке: средний урон за сессию. Карты и техника в историю не попадают. */
export interface SnapshotPlayer {
  name: string;
  battles: number;
  avgDamage: number | null;
}

export interface Snapshot {
  mode: Mode;
  /** бои с результатами */
  battles: number;
  players: number;
  wins: number;
  losses: number;
  winrate: number | null;
  avgDamage: number | null;
  /** все игроки сессии, от большего среднего урона к меньшему */
  playerStats: SnapshotPlayer[];
}

export interface HistoryFile {
  fileName: string;
  status: ImportStatus;
  mode: Mode | null;
  replayId?: string;
  /** реплей удалён из статистики после сохранения записи */
  removed?: boolean;
}

export interface HistoryEntry {
  id: string;
  title: string;
  /** название сгенерировано (не переименовано пользователем): его показываем на выбранном языке по titleAt */
  titleKind?: "auto" | "manual";
  titleAt?: number;
  /** запись создана автосохранением */
  auto: boolean;
  createdAt: number;
  updatedAt: number;
  files: HistoryFile[];
  snapshot: Snapshot | null;
  /** подпись состава статистики на момент записи */
  sig: string;
}

export interface Session {
  id: string;
  startedAt: number;
  /** запись истории, которая ведётся для этой сессии */
  entryId: string | null;
  files: HistoryFile[];
}

export const uid = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const newSession = (now: number): Session => ({ id: uid(), startedAt: now, entryId: null, files: [] });

const fmt = (lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[lang], o);
const dayMonth = (lang: Lang) => fmt(lang, { day: "numeric", month: "long" });
const dayMonthYear = (lang: Lang) => fmt(lang, { day: "numeric", month: "long", year: "numeric" });

export const fmtTime = (ts: number, lang: Lang = "ru") => fmt(lang, { hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
export const fmtDate = (ts: number, lang: Lang = "ru") => dayMonthYear(lang).format(new Date(ts));
const stamp = (ts: number, lang: Lang) => `${dayMonth(lang).format(new Date(ts))}, ${fmtTime(ts, lang)}`;
export const autoTitle = (ts: number, lang: Lang = "ru") => `${tr(lang, "Автосохранение")} · ${stamp(ts, lang)}`;
export const manualTitle = (ts: number, lang: Lang = "ru") => `${tr(lang, "Сохранено")} · ${stamp(ts, lang)}`;

/** Название записи: сгенерированные названия переводятся, переименованные остаются как есть. */
export function entryTitle(e: HistoryEntry, lang: Lang): string {
  if (!e.titleKind || e.titleAt === undefined) return e.title;
  return e.titleKind === "auto" ? autoTitle(e.titleAt, lang) : manualTitle(e.titleAt, lang);
}

/** Подпись состава статистики: меняется, когда в статистику добавили или убрали реплей либо сменили режим. */
export function signature(replays: StoredReplay[], mode: Mode): string {
  return `${mode}|${replays.map((r) => r.id).sort().join(",")}`;
}

export function makeSnapshot(replays: StoredReplay[], s: Pick<Settings, "mode" | "clan" | "onlyClan">): Snapshot | null {
  const a = buildAnalysis(replays, { mode: s.mode, clan: s.clan, onlyClan: s.onlyClan });
  if (a.overview.withResults === 0) return null;
  const o = a.overview;
  return {
    mode: s.mode,
    battles: o.withResults,
    players: o.players,
    wins: o.wins,
    losses: o.losses,
    winrate: o.winrate,
    avgDamage: o.avgDamage,
    playerStats: a.players.map((p) => ({ name: p.name, battles: p.battles, avgDamage: p.avgDamage })),
  };
}

export interface BuildEntryInput {
  existing: HistoryEntry | null;
  replays: StoredReplay[];
  files: HistoryFile[];
  settings: Pick<Settings, "mode" | "clan" | "onlyClan"> & { lang?: Lang };
  /** запись сделана кнопкой «Сохранить в историю» */
  manual: boolean;
  now: number;
}

/** Собирает или обновляет запись истории по текущей статистике. Записи, созданные вручную, остаются ручными. */
export function buildEntry({ existing, replays, files, settings, manual, now }: BuildEntryInput): HistoryEntry {
  const base = {
    updatedAt: now,
    files: files.map((f) => ({ ...f })),
    snapshot: makeSnapshot(replays, settings),
    sig: signature(replays, settings.mode),
  };
  if (!existing) {
    return { id: uid(), title: manual ? manualTitle(now, settings.lang) : autoTitle(now, settings.lang), titleKind: manual ? "manual" : "auto", titleAt: now, auto: !manual, createdAt: now, ...base };
  }
  if (manual && existing.auto) return { ...existing, ...base, auto: false, title: manualTitle(now, settings.lang), titleKind: "manual", titleAt: now };
  return { ...existing, ...base };
}

/** Запись «сохранена», если её сделал пользователь и в ней тот же состав статистики, что сейчас. */
export function isSaved(entry: HistoryEntry | null | undefined, replays: StoredReplay[], mode: Mode): boolean {
  return !!entry && !entry.auto && entry.sig === signature(replays, mode);
}

export const filesInStats = (e: HistoryEntry): number => e.files.filter((f) => f.replayId && !f.removed).length;

export interface EntryDay {
  key: string;
  label: string;
  entries: HistoryEntry[];
}

const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Записи по дням: новые дни сверху, внутри дня новые записи сверху. */
export function groupEntriesByDay(entries: HistoryEntry[], now = Date.now(), lang: Lang = "ru"): EntryDay[] {
  const map = new Map<string, HistoryEntry[]>();
  for (const e of [...entries].sort((a, b) => b.createdAt - a.createdAt)) {
    const k = dayKey(e.createdAt);
    map.set(k, [...(map.get(k) ?? []), e]);
  }
  const thisYear = new Date(now).getFullYear();
  return [...map.entries()].map(([key, list]) => {
    const d = new Date(list[0].createdAt);
    return { key, label: (d.getFullYear() === thisYear ? dayMonth(lang) : dayMonthYear(lang)).format(d), entries: list };
  });
}

/** Формат боёв записи: из снимка, иначе по загруженным реплеям, иначе по любому файлу. */
export function entryMode(e: HistoryEntry): Mode | null {
  return e.snapshot?.mode ?? e.files.find((f) => f.replayId && f.mode)?.mode ?? e.files.find((f) => f.mode)?.mode ?? null;
}

/**
 * Режим, который закреплён за загруженными реплеями: пока в статистике есть бои одного формата,
 * другой формат выбрать нельзя. null, если реплеев нет или в них смешаны оба формата.
 */
export function lockedMode(replays: StoredReplay[]): Mode | null {
  if (replays.length === 0) return null;
  const m = replays[0].mode;
  return replays.every((r) => r.mode === m) ? m : null;
}

export function matchesEntry(e: HistoryEntry, query: string, format: Mode | "all"): boolean {
  const q = query.trim().toLowerCase();
  if (q && !e.title.toLowerCase().includes(q) && !e.files.some((f) => f.fileName.toLowerCase().includes(q))) return false;
  return format === "all" || entryMode(e) === format;
}

export const STATUS_ORDER: ImportStatus[] = ["done", "noResults", "rejected", "error", "review"];

export function statusCounts(files: HistoryFile[]): { status: ImportStatus; count: number }[] {
  return STATUS_ORDER.map((status) => ({ status, count: files.filter((f) => f.status === status).length })).filter((c) => c.count > 0);
}

export interface StartInput {
  settings: Pick<Settings, "mode" | "clan" | "onlyClan" | "cleanStart"> & { lang?: Lang };
  replays: StoredReplay[];
  session: Session | null;
  history: HistoryEntry[];
  /** копия записи, оставленная при закрытии вкладки */
  pending: HistoryEntry | null;
  now: number;
}

export interface StartResult {
  replays: StoredReplay[];
  session: Session;
  history: HistoryEntry[];
  /** записи, которые изменились и требуют записи в хранилище */
  changed: HistoryEntry[];
  notice: { entryId: string; title: string } | null;
}

/**
 * Запуск приложения. Третий слой автосохранения: запись, не дописанную при закрытии вкладки, возвращаем в историю.
 * Если включено «Начинать с чистой статистики», прошлая сессия уходит в историю, а статистика очищается.
 */
export function restoreOnStart({ settings, replays, session, history, pending, now }: StartInput): StartResult {
  const changed: HistoryEntry[] = [];
  let list = history;
  if (pending) {
    const have = list.find((h) => h.id === pending.id);
    if (!have || have.updatedAt < pending.updatedAt) {
      list = [...list.filter((h) => h.id !== pending.id), pending];
      changed.push(pending);
    }
  }
  const cur = session ?? newSession(now);
  const hasData = replays.length > 0 || cur.files.length > 0;
  if (!settings.cleanStart || !hasData) return { replays, session: cur, history: list, changed, notice: null };

  const last = Math.max(cur.startedAt, ...replays.map((r) => r.addedAt));
  const existing = list.find((h) => h.id === cur.entryId) ?? null;
  const entry = buildEntry({ existing, replays, files: cur.files, settings, manual: false, now: existing ? Math.max(existing.updatedAt, last) : last });
  list = [...list.filter((h) => h.id !== entry.id), entry];
  changed.push(entry);
  return { replays: [], session: newSession(now), history: list, changed, notice: { entryId: entry.id, title: entry.title } };
}
