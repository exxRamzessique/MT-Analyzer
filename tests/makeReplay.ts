// Собирает синтетический .mtreplay: сигнатура, число блоков, затем [размер + JSON] для каждого блока.
export interface FakePlayer { name: string; team: number; clan?: string; tank?: string; damage?: number | null; account?: number }

export function makeReplay(opts: {
  map?: string; date?: string; recorder?: string; players: FakePlayer[]; winner?: 1 | 2; results?: boolean;
}): ArrayBuffer {
  const start = {
    mapName: opts.map ?? "01_karelia",
    mapDisplayName: "",
    playerName: opts.recorder ?? opts.players[0].name,
    dateTime: opts.date ?? "12.11.2026 18:42:00",
    clientVersionFromExe: "1.0",
    vehicles: Object.fromEntries(
      opts.players.map((p, i) => [String(i + 1), { name: p.name, team: p.team, clanAbbrev: p.clan ?? "", vehicleType: `ussr:R${i}_${p.tank ?? "Tank_" + i}` }]),
    ),
  };
  const blocks: unknown[] = [start];
  if (opts.results !== false) {
    blocks.push([
      {
        vehicles: Object.fromEntries(
          opts.players.map((p, i) => [String(i + 1), [p.damage === null ? { accountDBID: p.account ?? 1000 + i, team: p.team } : { damageDealt: p.damage ?? 0, accountDBID: p.account ?? 1000 + i, team: p.team }]]),
        ),
        players: {},
        common: { winnerTeam: opts.winner ?? 1 },
        personal: {},
      },
      {},
    ]);
  }
  const enc = new TextEncoder();
  const parts = blocks.map((b) => enc.encode(JSON.stringify(b)));
  const total = 8 + parts.reduce((s, p) => s + 4 + p.length, 0);
  const buf = new ArrayBuffer(total);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  bytes.set([0x12, 0x32, 0x34, 0x11], 0);
  view.setUint32(4, parts.length, true);
  let pos = 8;
  for (const p of parts) {
    view.setUint32(pos, p.length, true);
    bytes.set(p, pos + 4);
    pos += 4 + p.length;
  }
  return buf;
}

export const team = (n: number, side: number, clan: string, dmg: (i: number) => number | null = (i) => 1000 + i * 100): FakePlayer[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${clan}_${side}_${i}`, team: side, clan, tank: `T${i}`, damage: dmg(i) }));
