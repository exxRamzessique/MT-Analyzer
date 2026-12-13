import type { HistoryEntry } from "@/lib/history/model";
import { DEFAULT_SETTINGS, type Mode, type Settings, type StoredReplay } from "@/lib/replay/types";
import { SCHEMA_VERSION } from "./db";

export interface ExportFile {
  app: "mtanalyzer";
  schemaVersion: number;
  exportedAt: string;
  settings: Settings;
  replays: StoredReplay[];
  history: HistoryEntry[];
}

export function buildExport(settings: Settings, replays: StoredReplay[], history: HistoryEntry[] = []): ExportFile {
  return { app: "mtanalyzer", schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), settings, replays, history };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function isReplay(v: unknown): v is StoredReplay {
  if (!isObj(v)) return false;
  return (
    typeof v.id === "string" && typeof v.hash === "string" && typeof v.map === "string" &&
    typeof v.timestamp === "number" && typeof v.hasResults === "boolean" &&
    (v.mode === 7 || v.mode === 15) && Array.isArray(v.players)
  );
}

function isEntry(v: unknown): v is HistoryEntry {
  return isObj(v) && typeof v.id === "string" && typeof v.title === "string" && typeof v.createdAt === "number" && Array.isArray(v.files);
}

export type ParsedImport = { ok: true; replays: StoredReplay[]; settings: Settings | null; history: HistoryEntry[] } | { ok: false; error: string };

export function parseExport(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Файл не похож на JSON" };
  }
  if (!isObj(data) || data.app !== "mtanalyzer" || !Array.isArray(data.replays)) {
    return { ok: false, error: "Это не файл экспорта MTANALYZER" };
  }
  if (typeof data.schemaVersion === "number" && data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: "Файл создан более новой версией приложения" };
  }
  const replays = data.replays.filter(isReplay).map((r) => ({ ...r, mode: r.mode as Mode }));
  const settings = isObj(data.settings) ? ({ ...DEFAULT_SETTINGS, ...(data.settings as Partial<Settings>) } as Settings) : null;
  const history = Array.isArray(data.history) ? data.history.filter(isEntry) : [];
  return { ok: true, replays, settings, history };
}

export function mergeReplays(existing: StoredReplay[], incoming: StoredReplay[]) {
  const hashes = new Set(existing.map((r) => r.hash));
  const added: StoredReplay[] = [];
  for (const r of incoming) {
    if (hashes.has(r.hash)) continue;
    hashes.add(r.hash);
    added.push(r);
  }
  return { added, skipped: incoming.length - added.length };
}

export function downloadText(fileName: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
