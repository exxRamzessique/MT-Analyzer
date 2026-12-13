import { describe, expect, it } from "vitest";
import { niceScale } from "@/components/charts/niceScale";
import { parseReplay } from "@/lib/replay/parser";
import type { StoredReplay } from "@/lib/replay/types";
import { analysisToCsv, buildAnalysis, mean, share, topPlayers, winrate } from "@/lib/stats/aggregate";
import { buildExport, mergeReplays, parseExport } from "@/lib/storage/exportImport";
import { DEFAULT_SETTINGS } from "@/lib/replay/types";
import { makeReplay, team, type FakePlayer } from "./makeReplay";

let n = 0;
function stored(players: FakePlayer[], o: { map?: string; winner?: 1 | 2; mode?: 7 | 15; results?: boolean; ts?: number } = {}): StoredReplay {
  n += 1;
  const date = `${String(10 + (o.ts ?? n)).padStart(2, "0")}.11.2026 18:00:00`;
  const r = parseReplay(makeReplay({ players, map: o.map, winner: o.winner, results: o.results, date }), `f${n}.mtreplay`, String(n).padStart(64, "0"));
  return { ...r, mode: o.mode ?? 7, addedAt: 0 };
}
const side = (clan: string, n7 = 7, dmg: (i: number) => number | null = (i) => 1000 * (i + 1)) => team(n7, 1, clan, dmg);
const enemy = (n7 = 7) => team(n7, 2, "ENM");
const opts = { mode: 7 as const, clan: null, onlyClan: false };

describe("агрегаты", () => {
  it("среднее пропускает null, а не считает его нулём", () => {
    expect(mean([100, null, 300])).toBe(200);
    expect(mean([null, null])).toBeNull();
  });
  it("доли и винрейт только по известным", () => {
    expect(share([true, false, null, true])).toBeCloseTo(2 / 3);
    expect(share([null])).toBeNull();
    expect(winrate(3, 1)).toBe(0.75);
    expect(winrate(0, 0)).toBeNull();
  });

  it("считает игроков, средний урон и результаты своего клана", () => {
    const a = buildAnalysis([
      stored([...side("OUR"), ...enemy()], { winner: 1, map: "Карелия" }),
      stored([...side("OUR"), ...enemy()], { winner: 2, map: "Карелия" }),
      stored([...side("OUR"), ...enemy()], { winner: 1, map: "Ласвилль" }),
    ], opts);
    expect(a.clan).toBe("OUR");
    expect(a.players).toHaveLength(7);
    const best = a.players[0];
    expect(best.avgDamage).toBe(7000);
    expect(best.battles).toBe(3);
    expect(a.overview.wins).toBe(2);
    expect(a.overview.losses).toBe(1);
    expect(a.overview.winrate).toBeCloseTo(2 / 3);
    expect(a.maps.find((m) => m.map === "Карелия")).toMatchObject({ battles: 2, wins: 1, known: 2, winrate: 0.5 });
    expect(a.columns[0].opponentClan).toBe("ENM");
  });

  it("реплеи без результатов не попадают в расчёты, но видны колонкой", () => {
    const a = buildAnalysis([stored([...side("OUR"), ...enemy()]), stored([...side("OUR"), ...enemy()], { results: false })], opts);
    expect(a.overview.replays).toBe(2);
    expect(a.overview.withResults).toBe(1);
    expect(a.players[0].battles).toBe(1);
    expect(a.columns.filter((c) => !c.hasResults)).toHaveLength(1);
  });

  it("неизвестный урон не становится нулём в среднем", () => {
    const a = buildAnalysis([
      stored([...side("OUR", 7, (i) => (i === 0 ? null : 1000)), ...enemy()]),
      stored([...side("OUR", 7, () => 3000), ...enemy()]),
    ], opts);
    const p = a.players.find((x) => x.name === "OUR_1_0");
    expect(p?.avgDamage).toBe(3000);
    expect(p?.withDamage).toBe(1);
    expect(p?.battles).toBe(2);
  });

  it("фильтрует по режиму", () => {
    const list = [stored([...side("OUR"), ...enemy()]), stored([...side("OUR", 15), ...enemy(15)], { mode: 15 })];
    expect(buildAnalysis(list, { ...opts, mode: 7 }).overview.replays).toBe(1);
    expect(buildAnalysis(list, { ...opts, mode: 15 }).players).toHaveLength(15);
  });

  it("топ: 3 игрока для 7×7 и 5 для 15×15", () => {
    const a7 = buildAnalysis([stored([...side("OUR"), ...enemy()])], opts);
    expect(topPlayers(a7.players, 7)).toHaveLength(3);
    expect(topPlayers(a7.players, 15)).toHaveLength(5);
    expect(topPlayers(a7.players, 7)[0].avgDamage).toBeGreaterThanOrEqual(topPlayers(a7.players, 7)[1].avgDamage!);
  });

  it("техника и выживаемость: без данных остаются null", () => {
    const a = buildAnalysis([stored([...side("OUR"), ...enemy()])], opts);
    expect(a.vehicles.length).toBeGreaterThan(0);
    expect(a.vehicles.every((v) => v.survival === null)).toBe(true);
    expect(a.overview.survival).toBeNull();
  });

  it("CSV без общего урона", () => {
    const csv = analysisToCsv(buildAnalysis([stored([...side("OUR"), ...enemy()])], opts), true);
    expect(csv).toContain("Средний урон");
    expect(csv).not.toContain("Всего урона");
  });
});

describe("niceScale", () => {
  it("подбирает шаг и границы под разброс", () => {
    const s = niceScale(2500, 4400);
    expect(s.step).toBe(500);
    expect(s.ticks[0]).toBe(2000);
    expect(s.ticks[s.ticks.length - 1]).toBe(4500);
  });
  it("не делит на ноль при одинаковых значениях", () => {
    const s = niceScale(3000, 3000);
    expect(Number.isFinite(s.step)).toBe(true);
    expect(s.ticks.length).toBeGreaterThan(1);
  });
});

describe("экспорт и импорт", () => {
  it("цикл экспорт → импорт возвращает те же данные, дубли пропускаются", () => {
    const list = [stored([...side("OUR"), ...enemy()]), stored([...side("OUR"), ...enemy()])];
    const parsed = parseExport(JSON.stringify(buildExport(DEFAULT_SETTINGS, list)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.replays).toHaveLength(2);
    expect(mergeReplays(list, parsed.replays)).toMatchObject({ added: [], skipped: 2 });
    expect(mergeReplays([], parsed.replays).added).toHaveLength(2);
  });
  it("отклоняет чужие файлы", () => {
    expect(parseExport("не json").ok).toBe(false);
    expect(parseExport(JSON.stringify({ app: "other" })).ok).toBe(false);
  });
});
