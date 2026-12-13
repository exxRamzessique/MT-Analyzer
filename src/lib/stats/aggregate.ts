import type { Mode, ReplayPlayer, StoredReplay } from "@/lib/replay/types";
import { listClans, opponentClan, teamForClan } from "./teams";
import { tr, type Lang } from "@/lib/i18n-core";

export type Result = "win" | "loss" | "unknown";

export interface Column {
  replayId: string;
  map: string;
  dateTime: string;
  timestamp: number;
  opponentClan: string | null;
  hasResults: boolean;
  result: Result;
}

export interface PlayerBattle {
  replayId: string;
  map: string;
  tank: string;
  timestamp: number;
  dateTime: string;
  damage: number | null;
  survived: boolean | null;
  result: Result;
}

export interface PlayerStat {
  key: string;
  name: string;
  clan: string;
  battles: number;
  withDamage: number;
  avgDamage: number | null;
  maxDamage: number | null;
  survival: number | null;
  /** от новых к старым */
  entries: PlayerBattle[];
}

export interface MapStat {
  map: string;
  battles: number;
  wins: number;
  known: number;
  winrate: number | null;
}

export interface VehicleStat {
  tank: string;
  battles: number;
  avgDamage: number | null;
  survival: number | null;
}

export interface Overview {
  replays: number;
  withResults: number;
  noResults: number;
  players: number;
  avgDamage: number | null;
  survival: number | null;
  wins: number;
  losses: number;
  winrate: number | null;
}

export interface Analysis {
  clan: string | null;
  columns: Column[];
  players: PlayerStat[];
  maps: MapStat[];
  vehicles: VehicleStat[];
  overview: Overview;
}

export interface AnalysisOptions {
  mode: Mode;
  clan: string | null;
  onlyClan: boolean;
}

export const playerKey = (p: Pick<ReplayPlayer, "accountId" | "name">): string =>
  p.accountId !== null ? `id:${p.accountId}` : `n:${p.name}`;

/** Среднее по известным значениям; пропуски (null) не считаются нулями. */
export function mean(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? Math.round(known.reduce((s, v) => s + v, 0) / known.length) : null;
}

/** Доля true среди известных значений. */
export function share(values: (boolean | null)[]): number | null {
  const known = values.filter((v): v is boolean => v !== null);
  return known.length ? known.filter(Boolean).length / known.length : null;
}

export function winrate(wins: number, losses: number): number | null {
  return wins + losses > 0 ? wins / (wins + losses) : null;
}

const byAvgDesc = (a: PlayerStat, b: PlayerStat) =>
  (b.avgDamage ?? -1) - (a.avgDamage ?? -1) || a.name.localeCompare(b.name, "ru");

export function buildAnalysis(replays: StoredReplay[], opts: AnalysisOptions): Analysis {
  const modeReplays = replays.filter((r) => r.mode === opts.mode).sort((a, b) => b.timestamp - a.timestamp);
  const withRes = modeReplays.filter((r) => r.hasResults);
  const clan = opts.clan ?? listClans(withRes)[0] ?? null;

  const columns: Column[] = [];
  const perPlayer = new Map<string, PlayerStat>();
  const maps = new Map<string, { battles: number; wins: number; losses: number }>();
  let wins = 0;
  let losses = 0;

  for (const r of modeReplays) {
    const team = !r.hasResults ? null : clan ? teamForClan(r, clan) : r.recorderTeam;
    const result: Result = team === null || r.winnerTeam === null ? "unknown" : r.winnerTeam === team ? "win" : "loss";
    columns.push({
      replayId: r.id,
      map: r.map,
      dateTime: r.dateTime,
      timestamp: r.timestamp,
      opponentClan: opponentClan(r, team),
      hasResults: r.hasResults,
      result,
    });
    if (!r.hasResults || team === null) continue;

    if (result === "win") wins += 1;
    if (result === "loss") losses += 1;
    const m = maps.get(r.map) ?? { battles: 0, wins: 0, losses: 0 };
    m.battles += 1;
    if (result === "win") m.wins += 1;
    if (result === "loss") m.losses += 1;
    maps.set(r.map, m);

    const merged = new Map<string, PlayerBattle & { name: string; clan: string }>();
    for (const p of r.players) {
      if (p.team !== team || (opts.onlyClan && clan && p.clan !== clan)) continue;
      const key = playerKey(p);
      const prev = merged.get(key);
      if (prev) {
        // дубль игрока в одном бою: суммируем урон
        prev.damage = prev.damage === null && p.damage === null ? null : (prev.damage ?? 0) + (p.damage ?? 0);
        prev.tank = `${prev.tank} / ${p.tank}`;
      } else {
        merged.set(key, {
          replayId: r.id, map: r.map, tank: p.tank, timestamp: r.timestamp, dateTime: r.dateTime,
          damage: p.damage, survived: p.survived, result, name: p.name, clan: p.clan,
        });
      }
    }
    for (const [key, e] of merged) {
      let st = perPlayer.get(key);
      if (!st) {
        st = { key, name: e.name, clan: e.clan, battles: 0, withDamage: 0, avgDamage: null, maxDamage: null, survival: null, entries: [] };
        perPlayer.set(key, st);
      }
      const { name: _n, clan: _c, ...entry } = e;
      void _n; void _c;
      st.entries.push(entry);
    }
  }

  const players = [...perPlayer.values()];
  for (const p of players) {
    const dmg = p.entries.map((e) => e.damage);
    const known = dmg.filter((v): v is number => v !== null);
    p.battles = p.entries.length;
    p.withDamage = known.length;
    p.avgDamage = mean(dmg);
    p.maxDamage = known.length ? Math.max(...known) : null;
    p.survival = share(p.entries.map((e) => e.survived));
  }
  players.sort(byAvgDesc);

  const allEntries = players.flatMap((p) => p.entries);
  const vmap = new Map<string, typeof allEntries>();
  for (const e of allEntries) vmap.set(e.tank, [...(vmap.get(e.tank) ?? []), e]);
  const vehicles: VehicleStat[] = [...vmap.entries()]
    .map(([tank, list]) => ({
      tank,
      battles: list.length,
      avgDamage: mean(list.map((e) => e.damage)),
      survival: share(list.map((e) => e.survived)),
    }))
    .sort((a, b) => b.battles - a.battles || a.tank.localeCompare(b.tank, "ru"));

  const mapStats: MapStat[] = [...maps.entries()]
    .map(([map, m]) => ({ map, battles: m.battles, wins: m.wins, known: m.wins + m.losses, winrate: winrate(m.wins, m.losses) }))
    .sort((a, b) => b.battles - a.battles || a.map.localeCompare(b.map, "ru"));

  return {
    clan,
    columns,
    players,
    maps: mapStats,
    vehicles,
    overview: {
      replays: modeReplays.length,
      withResults: withRes.length,
      noResults: modeReplays.length - withRes.length,
      players: players.length,
      avgDamage: mean(allEntries.map((e) => e.damage)),
      survival: share(allEntries.map((e) => e.survived)),
      wins,
      losses,
      winrate: winrate(wins, losses),
    },
  };
}

/** Топ по среднему урону: 3 игрока для 7×7, 5 для 15×15. */
export function topPlayers(players: PlayerStat[], mode: Mode): PlayerStat[] {
  return players.filter((p) => p.avgDamage !== null).slice(0, mode === 7 ? 3 : 5);
}

function csvEscape(v: string | number): string {
  const s = String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function analysisToCsv(a: Analysis, showNoResults: boolean, lang: Lang = "ru"): string {
  const cols = a.columns.filter((c) => c.hasResults || showNoResults);
  const head = [tr(lang, "Клан"), tr(lang, "Игрок")];
  cols.forEach((c) => head.push(`${c.map} ${c.dateTime} · ${tr(lang, "танк")}`, `${c.map} ${c.dateTime} · ${tr(lang, "урон")}`));
  head.push(tr(lang, "Боёв"), tr(lang, "Средний урон"));
  const lines = [head.map(csvEscape).join(";")];
  for (const p of a.players) {
    const line: (string | number)[] = [a.clan ?? "", p.name];
    for (const c of cols) {
      const e = p.entries.find((x) => x.replayId === c.replayId);
      line.push(e ? e.tank : "", e && e.damage !== null ? e.damage : "");
    }
    line.push(p.battles, p.avgDamage ?? "");
    lines.push(line.map(csvEscape).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n");
}
