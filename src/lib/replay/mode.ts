import type { Mode, ParsedReplay } from "./types";

/** Режим по составу команд: обе команды по 7 → 7×7, обе по 15 → 15×15, иначе null (не угадываем). */
export function detectMode(r: Pick<ParsedReplay, "players">): Mode | null {
  const sizes = new Map<number, number>();
  for (const p of r.players) sizes.set(p.team, (sizes.get(p.team) ?? 0) + 1);
  const list = [...sizes.values()];
  if (list.length !== 2) return null;
  if (list.every((n) => n === 7)) return 7;
  if (list.every((n) => n === 15)) return 15;
  return null;
}
