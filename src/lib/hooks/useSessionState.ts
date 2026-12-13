"use client";
import { isSaved, lockedMode } from "@/lib/history/model";
import { useStore } from "@/lib/store";

/** Состояние текущей аналитики: сколько реплеев в статистике, пуста ли она и сохранена ли в историю. */
export function useSessionState() {
  const replays = useStore((s) => s.replays);
  const files = useStore((s) => s.session.files.length);
  const entryId = useStore((s) => s.session.entryId);
  const history = useStore((s) => s.history);
  const mode = useStore((s) => s.settings.mode);
  const entry = history.find((h) => h.id === entryId) ?? null;
  return { lock: lockedMode(replays), count: replays.length, empty: replays.length === 0 && files === 0, saved: isSaved(entry, replays, mode), entry };
}
