import { describe, expect, it } from "vitest";
import {
  autoTitle, buildEntry, entryMode, filesInStats, groupEntriesByDay, isSaved, lockedMode, makeSnapshot, matchesEntry, newSession,
  restoreOnStart, signature, statusCounts, type HistoryEntry, type HistoryFile,
} from "@/lib/history/model";
import { parseReplay } from "@/lib/replay/parser";
import { DEFAULT_SETTINGS, type StoredReplay } from "@/lib/replay/types";
import { buildExport, parseExport } from "@/lib/storage/exportImport";
import { makeReplay, team } from "./makeReplay";

let n = 0;
const mk = (opts: { map?: string; results?: boolean; addedAt?: number } = {}): StoredReplay => {
  n += 1;
  const players = [...team(7, 1, "OUR", (i) => 1000 + i * 100), ...team(7, 2, "ENM")];
  const date = `${String(10 + (n % 15)).padStart(2, "0")}.11.2026 18:00:00`;
  return {
    ...parseReplay(makeReplay({ players, map: opts.map, results: opts.results, winner: 1, date }), `f${n}.mtreplay`, String(n).padStart(64, "0")),
    mode: 7,
    addedAt: opts.addedAt ?? 1_000,
  };
};
const files = (rs: StoredReplay[]): HistoryFile[] => rs.map((r) => ({ fileName: r.fileName, status: r.hasResults ? "done" : "noResults", mode: 7, replayId: r.id }));
const S = { mode: 7 as const, clan: null, onlyClan: false };

describe("снимок аналитики", () => {
  it("хранит средний урон каждого игрока и не хранит карты и технику", () => {
    const rs = [mk({ map: "01_karelia" }), mk({ map: "02_prokhorovka" })];
    const snap = makeSnapshot(rs, S)!;
    expect(snap.battles).toBe(2);
    expect(snap.players).toBe(7);
    expect(snap.playerStats).toHaveLength(7);
    expect(snap.playerStats[0].avgDamage).toBeGreaterThanOrEqual(snap.playerStats[6].avgDamage!);
    expect(snap.playerStats.every((p) => p.battles === 2)).toBe(true);
    expect(Object.keys(snap).sort()).toEqual(["avgDamage", "battles", "losses", "mode", "playerStats", "players", "winrate", "wins"]);
    expect(JSON.stringify(snap)).not.toMatch(/map|vehicle|tank/i);
  });
  it("без боёв с результатами снимка нет", () => {
    expect(makeSnapshot([mk({ results: false })], S)).toBeNull();
    expect(makeSnapshot([], S)).toBeNull();
  });
});

describe("записи истории", () => {
  it("автосохранение создаёт запись «Авто», ручное сохранение делает её обычной", () => {
    const rs = [mk()];
    const auto = buildEntry({ existing: null, replays: rs, files: files(rs), settings: S, manual: false, now: 5_000 });
    expect(auto.auto).toBe(true);
    expect(auto.title).toBe(autoTitle(5_000));
    const manual = buildEntry({ existing: auto, replays: rs, files: files(rs), settings: S, manual: true, now: 9_000 });
    expect(manual.id).toBe(auto.id);
    expect(manual.auto).toBe(false);
    expect(manual.title).toMatch(/^Сохранено · /);
    // дальнейшее автосохранение обновляет снимок, но не превращает запись обратно в «Авто» и не меняет название
    const rs2 = [...rs, mk()];
    const upd = buildEntry({ existing: manual, replays: rs2, files: files(rs2), settings: S, manual: false, now: 12_000 });
    expect(upd.auto).toBe(false);
    expect(upd.title).toBe(manual.title);
    expect(upd.snapshot!.battles).toBe(2);
    expect(upd.createdAt).toBe(manual.createdAt);
  });
  it("«сохранена» только для ручной записи с тем же составом", () => {
    const rs = [mk()];
    const auto = buildEntry({ existing: null, replays: rs, files: files(rs), settings: S, manual: false, now: 1 });
    expect(isSaved(auto, rs, 7)).toBe(false);
    const manual = buildEntry({ existing: auto, replays: rs, files: files(rs), settings: S, manual: true, now: 2 });
    expect(isSaved(manual, rs, 7)).toBe(true);
    expect(isSaved(manual, [...rs, mk()], 7)).toBe(false);
    expect(isSaved(null, rs, 7)).toBe(false);
    expect(signature(rs, 7)).not.toBe(signature(rs, 15));
  });
  it("считает файлы в статистике: удалённые не в счёт", () => {
    const rs = [mk(), mk(), mk()];
    const f = files(rs);
    f[1].removed = true;
    f.push({ fileName: "r15.mtreplay", status: "rejected", mode: 15 });
    const e = buildEntry({ existing: null, replays: rs, files: f, settings: S, manual: true, now: 1 });
    expect(filesInStats(e)).toBe(2);
    expect(statusCounts(e.files)).toEqual([{ status: "done", count: 3 }, { status: "rejected", count: 1 }]);
  });
  it("группирует по дням и ищет по названию, файлам и статусу", () => {
    const mkEntry = (title: string, createdAt: number, fs: HistoryFile[]): HistoryEntry => ({ id: title, title, auto: false, createdAt, updatedAt: createdAt, files: fs, snapshot: null, sig: "" });
    const d1 = new Date(2026, 11, 7, 18, 42).getTime();
    const d1b = new Date(2026, 11, 7, 9, 30).getTime();
    const d2 = new Date(2026, 11, 6, 21, 5).getTime();
    const a = mkEntry("Вечер", d1, [{ fileName: "b0.mtreplay", status: "done", mode: 7 }]);
    const b = mkEntry("Тест", d1b, [{ fileName: "r15.mtreplay", status: "rejected", mode: 15 }]);
    const c = mkEntry("Турнир", d2, []);
    const days = groupEntriesByDay([b, c, a], new Date(2026, 11, 13).getTime());
    expect(days.map((d) => d.label)).toEqual(["7 декабря", "6 декабря"]);
    expect(days[0].entries.map((e) => e.title)).toEqual(["Вечер", "Тест"]);
    expect(matchesEntry(a, "b0", "all")).toBe(true);
    expect(matchesEntry(a, "ВЕЧ", "all")).toBe(true);
    expect(entryMode(a)).toBe(7);
    expect(entryMode(b)).toBe(15);
    expect(matchesEntry(a, "", 7)).toBe(true);
    expect(matchesEntry(a, "", 15)).toBe(false);
    expect(matchesEntry(b, "", 15)).toBe(true);
    expect(matchesEntry(b, "r15", 7)).toBe(false);
  });
});

describe("закрепление формата", () => {
  it("пока в аналитике есть реплеи одного формата, другой выбрать нельзя", () => {
    expect(lockedMode([])).toBeNull();
    expect(lockedMode([mk(), mk()])).toBe(7);
    expect(lockedMode([mk(), { ...mk(), mode: 15 }])).toBeNull();
  });
});

describe("запуск приложения", () => {
  const settings = { ...S, cleanStart: true };
  it("с чистым стартом прошлая сессия уходит в историю, статистика очищается", () => {
    const rs = [mk({ addedAt: 50_000 }), mk({ addedAt: 60_000 })];
    const session = { ...newSession(40_000), files: files(rs) };
    const r = restoreOnStart({ settings, replays: rs, session, history: [], pending: null, now: 100_000 });
    expect(r.replays).toEqual([]);
    expect(r.session.files).toEqual([]);
    expect(r.session.id).not.toBe(session.id);
    expect(r.history).toHaveLength(1);
    expect(r.history[0].auto).toBe(true);
    expect(r.history[0].title).toBe(autoTitle(60_000));
    expect(r.history[0].snapshot!.battles).toBe(2);
    expect(r.notice).toEqual({ entryId: r.history[0].id, title: r.history[0].title });
    expect(r.changed).toHaveLength(1);
  });
  it("обновляет существующую запись сессии, а не создаёт вторую", () => {
    const rs = [mk({ addedAt: 50_000 })];
    const first = buildEntry({ existing: null, replays: rs, files: files(rs), settings: S, manual: true, now: 51_000 });
    const session = { ...newSession(40_000), files: files(rs), entryId: first.id };
    const r = restoreOnStart({ settings, replays: rs, session, history: [first], pending: null, now: 100_000 });
    expect(r.history).toHaveLength(1);
    expect(r.history[0].id).toBe(first.id);
    expect(r.history[0].title).toBe(first.title);
  });
  it("без чистого старта сессия продолжается", () => {
    const rs = [mk()];
    const session = { ...newSession(1), files: files(rs) };
    const r = restoreOnStart({ settings: { ...settings, cleanStart: false }, replays: rs, session, history: [], pending: null, now: 9 });
    expect(r.replays).toBe(rs);
    expect(r.session).toBe(session);
    expect(r.notice).toBeNull();
    expect(r.history).toEqual([]);
  });
  it("пустая сессия ничего не создаёт", () => {
    const r = restoreOnStart({ settings, replays: [], session: null, history: [], pending: null, now: 9 });
    expect(r.history).toEqual([]);
    expect(r.notice).toBeNull();
  });
  it("запись, не дописанная при закрытии вкладки, возвращается в историю", () => {
    const rs = [mk()];
    const old = buildEntry({ existing: null, replays: rs, files: files(rs), settings: S, manual: false, now: 1_000 });
    const newer = { ...old, updatedAt: 2_000, title: "Новее" };
    const r = restoreOnStart({ settings: { ...settings, cleanStart: false }, replays: [], session: null, history: [old], pending: newer, now: 9_000 });
    expect(r.history).toHaveLength(1);
    expect(r.history[0].title).toBe("Новее");
    const stale = restoreOnStart({ settings: { ...settings, cleanStart: false }, replays: [], session: null, history: [newer], pending: old, now: 9_000 });
    expect(stale.history[0].title).toBe("Новее");
    expect(stale.changed).toEqual([]);
    const fresh = restoreOnStart({ settings: { ...settings, cleanStart: false }, replays: [], session: null, history: [], pending: old, now: 9_000 });
    expect(fresh.history).toHaveLength(1);
  });
});

describe("экспорт вместе с историей", () => {
  it("история переживает экспорт и импорт, старые файлы без истории читаются", () => {
    const rs = [mk()];
    const e = buildEntry({ existing: null, replays: rs, files: files(rs), settings: S, manual: true, now: 1 });
    const parsed = parseExport(JSON.stringify(buildExport(DEFAULT_SETTINGS, rs, [e])));
    expect(parsed.ok && parsed.history).toEqual([e]);
    const old = { app: "mtanalyzer", schemaVersion: 1, settings: DEFAULT_SETTINGS, replays: rs };
    const p2 = parseExport(JSON.stringify(old));
    expect(p2.ok && p2.history).toEqual([]);
  });
});
