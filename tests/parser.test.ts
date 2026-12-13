import { describe, expect, it } from "vitest";
import { classifyReplay } from "@/lib/replay/classify";
import { detectMode } from "@/lib/replay/mode";
import { parseReplay } from "@/lib/replay/parser";
import { makeReplay, team } from "./makeReplay";

describe("parseReplay", () => {
  it("читает карту, игроков, клан, урон и победителя", () => {
    const r = parseReplay(makeReplay({ players: [...team(7, 1, "AAA"), ...team(7, 2, "BBB")], winner: 1 }), "a.mtreplay", "h".repeat(64));
    expect(r.map).toBe("Карелия");
    expect(r.players).toHaveLength(14);
    expect(r.players[0].clan).toBe("AAA");
    expect(r.players[0].damage).toBe(1000);
    expect(r.winnerTeam).toBe(1);
    expect(r.hasResults).toBe(true);
    expect(r.id).toBe("h".repeat(16));
  });

  it("без итогов урон равен null, а не нулю", () => {
    const r = parseReplay(makeReplay({ players: [...team(7, 1, "AAA"), ...team(7, 2, "BBB")], results: false }), "a.mtreplay");
    expect(r.hasResults).toBe(false);
    expect(r.players.every((p) => p.damage === null)).toBe(true);
  });

  it("нулевой урон остаётся нулём", () => {
    const r = parseReplay(makeReplay({ players: [{ name: "x", team: 1, damage: 0 }, { name: "y", team: 2, damage: 50 }] }), "a.mtreplay");
    expect(r.players.find((p) => p.name === "x")?.damage).toBe(0);
  });

  it("выживаемость остаётся null, пока поле не подтверждено", () => {
    const r = parseReplay(makeReplay({ players: team(2, 1, "A") }), "a.mtreplay");
    expect(r.players.every((p) => p.survived === null)).toBe(true);
  });

  it("запоминает accountId", () => {
    const r = parseReplay(makeReplay({ players: [{ name: "x", team: 1, account: 777 }, { name: "y", team: 2 }] }), "a.mtreplay");
    expect(r.players.find((p) => p.name === "x")?.accountId).toBe(777);
  });

  it("битый файл даёт понятную ошибку", () => {
    expect(() => parseReplay(new ArrayBuffer(4), "bad.mtreplay")).toThrow(/маленький/);
    expect(() => parseReplay(new Uint8Array(64).buffer, "bad.mtreplay")).toThrow(/не похоже на файл реплея/);
  });
});

describe("detectMode / classifyReplay", () => {
  const mk = (a: number, b: number, results = true) =>
    parseReplay(makeReplay({ players: [...team(a, 1, "A"), ...team(b, 2, "B")], results }), "r.mtreplay", "x".repeat(64));

  it("определяет режим по составу команд", () => {
    expect(detectMode(mk(7, 7))).toBe(7);
    expect(detectMode(mk(15, 15))).toBe(15);
    expect(detectMode(mk(7, 6))).toBeNull();
    expect(detectMode(mk(12, 15))).toBeNull();
  });

  it("принимает подходящий режим", () => {
    expect(classifyReplay(mk(7, 7), 7).status).toBe("done");
  });
  it("отклоняет чужой режим с понятной причиной", () => {
    const c = classifyReplay(mk(15, 15), 7);
    expect(c.status).toBe("rejected");
    expect(c.reason).toContain("15×15");
  });
  it("не угадывает неоднозначный режим", () => {
    expect(classifyReplay(mk(7, 6), 7).status).toBe("review");
  });
  it("различает «нет результатов» и ошибку", () => {
    expect(classifyReplay(mk(7, 7, false), 7).status).toBe("noResults");
  });
});
