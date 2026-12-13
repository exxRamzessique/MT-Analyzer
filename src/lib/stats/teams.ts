import type { ParsedReplay } from "@/lib/replay/types";

export function listClans(replays: Pick<ParsedReplay, "players" | "recorderTeam">[]): string[] {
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

/** Команда клана: где больше игроков клана; при ничьей – команда записавшего. */
export function teamForClan(r: Pick<ParsedReplay, "players" | "recorderTeam">, clan: string): number | null {
  const counts = new Map<number, number>();
  for (const p of r.players) if (p.clan === clan) counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
  if (counts.size === 0) return null;
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1] && r.recorderTeam !== null) return r.recorderTeam;
  return sorted[0][0];
}

/** Самый частый клан в команде-сопернике, иначе null. */
export function opponentClan(r: Pick<ParsedReplay, "players">, team: number | null): string | null {
  if (team === null) return null;
  const counts = new Map<string, number>();
  for (const p of r.players) if (p.team !== team && p.clan) counts.set(p.clan, (counts.get(p.clan) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}
