// Парсер файлов реплеев «Мира танков» (.mtreplay, совместим с .wotreplay).
// Формат: 4 байта сигнатуры, uint32 число блоков, затем для каждого блока uint32 размер + JSON.
// Блок 1 – состав боя на старте, блок 2 – итоги боя (если реплей доигран).
import type { ParsedReplay, ReplayPlayer } from "./types";

/**
 * Выживаемость: в итогах боя за неё отвечает причина выбытия (deathReason, -1 = жив).
 * Пока поле не проверено на настоящем .mtreplay, расчёт выключен и парсер отдаёт null.
 */
export const SURVIVAL_FIELD_CONFIRMED = false;

type Json = Record<string, unknown>;

function isObj(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export function prettyTank(raw: string): string {
  if (!raw) return "—";
  // 'ussr:R231_Object_278' / 'germany-G89_Leopard1' -> 'Object 278' / 'Leopard1'
  const afterNation = raw.replace(/^[a-z_]+[:-]/, "");
  const noPrefix = afterNation.replace(/^[A-Za-z]+\d+[A-Za-z]*_/, "");
  return noPrefix.replace(/_/g, " ").trim() || afterNation;
}

const MAP_NAMES: Record<string, string> = {
  "01_karelia": "Карелия", "02_malinovka": "Малиновка", "04_himmelsdorf": "Химмельсдорф",
  "05_prohorovka": "Прохоровка", "06_ensk": "Энск", "07_lakeville": "Ласвилль",
  "08_ruinberg": "Руинберг", "10_hills": "Рудники", "11_murovanka": "Мурованка",
  "13_erlenberg": "Эрленберг", "17_munchen": "Уайдпарк", "14_siegfried_line": "Линия Зигфрида",
  "18_cliff": "Утёс", "28_desert": "Песчаная река", "29_el_hallouf": "Эль-Халлуф",
  "33_fjord": "Фьорды", "34_redshire": "Редшир", "35_steppes": "Степи",
  "36_fishing_bay": "Рыбацкая бухта", "38_mannerheim_line": "Линия Маннергейма",
  "44_north_america": "Лайв Окс", "45_north_america": "Хайвей", "47_canada_a": "Тихий берег",
  "60_asia_miao": "Жемчужная река", "90_minsk": "Минск", "95_lost_city_ctf": "Затерянный город",
  "114_czech": "Промзона", "127_japort": "Старая гавань", "500_stalingrad": "Сталинград",
  "503_kaliningrad": "Калининград",
};

function mapTitle(display: string, tech: string): string {
  if (display.trim()) return display.trim();
  if (MAP_NAMES[tech]) return MAP_NAMES[tech];
  const cleaned = tech.replace(/^\d+_/, "").replace(/_/g, " ").trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Неизвестная карта";
}

function parseDate(s: string): number {
  // "dd.mm.yyyy hh:mm:ss"
  const m = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!m) return 0;
  return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]).getTime();
}

function readBlocks(buf: ArrayBuffer): unknown[] {
  const bytes = new Uint8Array(buf);
  if (bytes.length < 12) throw new Error("Файл слишком маленький");
  const view = new DataView(buf);
  // Сигнатура у разных версий клиента может отличаться, поэтому проверяем структуру файла
  const count = view.getUint32(4, true);
  const first = view.getUint32(8, true);
  if (count < 1 || count > 10 || first <= 0 || 12 + first > bytes.length || bytes[12] !== 0x7b) {
    throw new Error("Это не похоже на файл реплея (.mtreplay / .wotreplay)");
  }
  const decoder = new TextDecoder("utf-8");
  const blocks: unknown[] = [];
  let pos = 8;
  for (let i = 0; i < count; i++) {
    if (pos + 4 > bytes.length) break;
    const size = view.getUint32(pos, true);
    pos += 4;
    if (size <= 0 || pos + size > bytes.length) break;
    const text = decoder.decode(bytes.subarray(pos, pos + size));
    pos += size;
    try {
      blocks.push(JSON.parse(text));
    } catch {
      blocks.push(null);
    }
  }
  return blocks;
}

function sumDamage(entry: unknown): number | null {
  const list = Array.isArray(entry) ? entry : [entry];
  let total = 0;
  let found = false;
  for (const e of list) {
    if (isObj(e)) {
      const d = num(e.damageDealt);
      if (d !== null) {
        total += d;
        found = true;
      }
    }
  }
  return found ? total : null;
}

function survivedFrom(entry: unknown): boolean | null {
  if (!SURVIVAL_FIELD_CONFIRMED) return null;
  const f = Array.isArray(entry) ? entry[0] : entry;
  if (!isObj(f)) return null;
  const d = num(f.deathReason);
  return d === null ? null : d === -1;
}

export function parseReplay(buf: ArrayBuffer, fileName: string, hash = ""): ParsedReplay {
  const blocks = readBlocks(buf);
  const start = blocks.find((b) => isObj(b)) as Json | undefined;
  if (!start) throw new Error("Не удалось прочитать данные боя из реплея");

  // Итоги боя (второй блок): [итоги, состав по vehicleID, фраги] либо просто объект итогов
  let results: Json | null = null;
  let info: Json = {};
  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i];
    const candidate = Array.isArray(b) ? b[0] : b;
    if (isObj(candidate) && (isObj(candidate.vehicles) || isObj(candidate.players) || isObj(candidate.common))) {
      results = candidate;
      if (Array.isArray(b) && isObj(b[1])) info = b[1];
      break;
    }
  }

  const startVehicles = isObj(start.vehicles) ? start.vehicles : {};
  const resVehicles: Json = results && isObj(results.vehicles) ? results.vehicles : {};
  const resPlayers: Json = results && isObj(results.players) ? results.players : {};

  const firstOf = (entry: unknown): Json | null => {
    const f = Array.isArray(entry) ? entry[0] : entry;
    return isObj(f) ? f : null;
  };

  const ids = new Set<string>([...Object.keys(startVehicles), ...Object.keys(info), ...Object.keys(resVehicles)]);
  const players: ReplayPlayer[] = [];

  for (const vid of ids) {
    const s = isObj(startVehicles[vid]) ? (startVehicles[vid] as Json) : {};
    const inf = isObj(info[vid]) ? (info[vid] as Json) : {};
    const resEntry = resVehicles[vid];
    const rv = firstOf(resEntry);
    const acc = rv && rv.accountDBID !== undefined ? resPlayers[String(rv.accountDBID)] : undefined;
    const rp = isObj(acc) ? acc : null;

    // В итогах у противников ники могут быть анонимизированы – realName хранит настоящий
    const name = (rp && str(rp.realName)) || str(inf.name) || str(s.name) || str(inf.fakeName) || `id:${vid}`;
    const clan = str(inf.clanAbbrev) || str(s.clanAbbrev) || (rp ? str(rp.clanAbbrev) : "");
    const team = num(inf.team) ?? num(s.team) ?? (rv ? num(rv.team) : null) ?? (rp ? num(rp.team) : null) ?? 0;
    const tankRaw = str(inf.vehicleType) || str(s.vehicleType);

    players.push({
      vehicleId: vid,
      accountId: rv ? num(rv.accountDBID) : null,
      survived: resEntry !== undefined ? survivedFrom(resEntry) : null,
      name,
      clan,
      team,
      tankRaw,
      tank: prettyTank(tankRaw),
      damage: resEntry !== undefined ? sumDamage(resEntry) : null,
    });
  }

  if (players.length === 0) throw new Error("В реплее не найден список игроков");

  const recorder = str(start.playerName);
  let recorderTeam: number | null = null;
  const rec = players.find((p) => p.name === recorder);
  if (rec) recorderTeam = rec.team;
  if (recorderTeam === null && results && isObj(results.personal)) {
    for (const [k, v] of Object.entries(results.personal)) {
      if (k === "avatar") continue;
      const f = firstOf(v);
      const t = f ? num(f.team) : null;
      if (t) {
        recorderTeam = t;
        break;
      }
    }
  }

  const common = results && isObj(results.common) ? results.common : null;
  const winnerRaw = common ? num(common.winnerTeam) : null;
  const winnerTeam = winnerRaw === 1 || winnerRaw === 2 ? winnerRaw : null;

  const dateTime = str(start.dateTime);
  const hasResults = players.some((p) => p.damage !== null);
  const mapTech = str(start.mapName);

  return {
    id: hash ? hash.slice(0, 16) : `${fileName}-${dateTime}`,
    hash,
    fileName,
    map: mapTitle(str(start.mapDisplayName), mapTech),
    mapTech,
    recorder,
    recorderTeam,
    winnerTeam,
    dateTime,
    timestamp: parseDate(dateTime),
    version: str(start.clientVersionFromExe) || str(start.clientVersionFromXml),
    hasResults,
    players,
  };
}
