import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { HistoryEntry, Session } from "@/lib/history/model";
import { DEFAULT_SETTINGS, type Settings, type StoredReplay } from "@/lib/replay/types";

interface MtDb extends DBSchema {
  replays: { key: string; value: StoredReplay; indexes: { hash: string; timestamp: number } };
  meta: { key: string; value: unknown };
  history: { key: string; value: HistoryEntry };
}

export const SCHEMA_VERSION = 2;
let dbPromise: Promise<IDBPDatabase<MtDb>> | null = null;

function db(): Promise<IDBPDatabase<MtDb>> {
  if (!dbPromise) {
    dbPromise = openDB<MtDb>("mtanalyzer", SCHEMA_VERSION, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const s = d.createObjectStore("replays", { keyPath: "id" });
          s.createIndex("hash", "hash", { unique: true });
          s.createIndex("timestamp", "timestamp");
          d.createObjectStore("meta");
        }
        if (oldVersion < 2) d.createObjectStore("history", { keyPath: "id" });
      },
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

export async function loadAll(): Promise<StoredReplay[]> {
  return (await db()).getAll("replays");
}
export async function putReplay(r: StoredReplay): Promise<void> {
  await (await db()).put("replays", r);
}
export async function putMany(list: StoredReplay[]): Promise<void> {
  const d = await db();
  const tx = d.transaction("replays", "readwrite");
  await Promise.all([...list.map((r) => tx.store.put(r)), tx.done]);
}
export async function deleteReplay(id: string): Promise<void> {
  await (await db()).delete("replays", id);
}
/** Очищает только текущую статистику (реплеи), история остаётся. */
export async function clearReplays(): Promise<void> {
  await (await db()).clear("replays");
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  return (await db()).getAll("history");
}
export async function putEntry(e: HistoryEntry): Promise<void> {
  await (await db()).put("history", e);
}
export async function putEntries(list: HistoryEntry[]): Promise<void> {
  const d = await db();
  const tx = d.transaction("history", "readwrite");
  await Promise.all([...list.map((e) => tx.store.put(e)), tx.done]);
}
export async function deleteEntry(id: string): Promise<void> {
  await (await db()).delete("history", id);
}
export async function clearHistory(): Promise<void> {
  await (await db()).clear("history");
}

/** Стирает всё: реплеи, историю и сессию (настройки остаются). */
export async function clearEverything(): Promise<void> {
  const d = await db();
  await Promise.all([d.clear("replays"), d.clear("history"), d.delete("meta", "session")]);
}

export async function loadSession(): Promise<Session | null> {
  return ((await (await db()).get("meta", "session")) as Session | undefined) ?? null;
}
export async function saveSession(s: Session): Promise<void> {
  await (await db()).put("meta", s, "session");
}

export async function loadSettings(): Promise<Settings> {
  const saved = (await (await db()).get("meta", "settings")) as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
}
export async function saveSettings(s: Settings): Promise<void> {
  await (await db()).put("meta", s, "settings");
}
