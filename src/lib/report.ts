import type { ParsedReplay, ReplayPlayer } from "./replay";

export type Mode = 7 | 15;

export interface Cell {
  tank: string;
  damage: number | null;
}

export interface BattleCol {
  replay: ParsedReplay;
  team: number | null;
  result: "win" | "loss" | "unknown";
  teamSize: number;
}

export interface Row {
  name: string;
  clan: string;
  cells: (Cell | null)[];
  total: number;
  played: number;
  avg: number;
}

export interface Report {
  clan: string;
  battles: BattleCol[];
  rows: Row[];
  warnings: string[];
}

export function listClans(replays: ParsedReplay[]): string[] {
  const counts = new Map<string, number>();
  for (const r of replays) {
    for (const p of r.players) {
      if (!p.clan) continue;
      // Клан записавшего реплей учитываем с повышенным весом
      const w = r.recorderTeam !== null && p.team === r.recorderTeam ? 1000 : 1;
      counts.set(p.clan, (counts.get(p.clan) ?? 0) + w);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

function teamForClan(r: ParsedReplay, clan: string): number | null {
  const counts = new Map<number, number>();
  for (const p of r.players) {
    if (p.clan === clan) counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1] && r.recorderTeam !== null) {
    return r.recorderTeam;
  }
  return sorted[0][0];
}

export function buildReport(replays: ParsedReplay[], clan: string, onlyClan: boolean, mode: Mode): Report {
  const warnings: string[] = [];
  const battles: BattleCol[] = [];
  const perBattle: ReplayPlayer[][] = [];

  replays.forEach((r, idx) => {
    const team = teamForClan(r, clan);
    let list: ReplayPlayer[] = [];
    if (team !== null) {
      list = r.players.filter((p) => p.team === team && (!onlyClan || p.clan === clan));
    } else {
      warnings.push(`Бой ${idx + 1} (${r.map}): клан [${clan}] не найден.`);
    }
    if (!r.hasResults) {
      warnings.push(`Бой ${idx + 1} (${r.map}, ${r.fileName}): в реплее нет итогов боя — урон недоступен. Досмотрите реплей до конца и сохраните заново.`);
    }
    if (team !== null) {
      const size = r.players.filter((p) => p.team === team).length;
      if (size > mode) {
        warnings.push(`Бой ${idx + 1} (${r.map}): в команде ${size} игроков, а выбран формат ${mode} на ${mode}.`);
      }
    }
    battles.push({
      replay: r,
      team,
      result: team === null || r.winnerTeam === null ? "unknown" : r.winnerTeam === team ? "win" : "loss",
      teamSize: list.length,
    });
    perBattle.push(list);
  });

  const map = new Map<string, Row>();
  perBattle.forEach((list, i) => {
    for (const p of list) {
      let row = map.get(p.name);
      if (!row) {
        row = { name: p.name, clan: p.clan, cells: replays.map(() => null), total: 0, played: 0, avg: 0 };
        map.set(p.name, row);
      }
      const prev = row.cells[i];
      // На случай дублей имени в одном бою – суммируем
      row.cells[i] = prev
        ? { tank: `${prev.tank} / ${p.tank}`, damage: (prev.damage ?? 0) + (p.damage ?? 0) }
        : { tank: p.tank, damage: p.damage };
    }
  });

  const rows = [...map.values()];
  for (const row of rows) {
    for (const c of row.cells) {
      if (c) {
        row.played += 1;
        row.total += c.damage ?? 0;
      }
    }
    row.avg = row.played ? Math.round(row.total / row.played) : 0;
  }
  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  return { clan, battles, rows, warnings };
}

function csvEscape(v: string | number): string {
  const s = String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportToCsv(report: Report): string {
  const head: string[] = ["Клан", "Игрок"];
  report.battles.forEach((b, i) => {
    head.push(`Бой ${i + 1} · ${b.replay.map} · танк`, `Бой ${i + 1} · ${b.replay.map} · урон`);
  });
  head.push("Боёв", "Средний урон");
  const lines = [head.map(csvEscape).join(";")];
  for (const r of report.rows) {
    const line: (string | number)[] = [report.clan, r.name];
    r.cells.forEach((c) => {
      line.push(c ? c.tank : "", c && c.damage !== null ? c.damage : "");
    });
    line.push(r.played, r.avg);
    lines.push(line.map(csvEscape).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n");
}
