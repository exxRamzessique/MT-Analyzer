"use client";
import { create } from "zustand";
import { buildEntry, lockedMode, newSession, restoreOnStart, type HistoryEntry, type HistoryFile, type Session } from "@/lib/history/model";
import { tr } from "@/lib/i18n-core";
import * as storage from "@/lib/storage/db";
import { DEFAULT_SETTINGS, type ImportItem, type Settings, type StoredReplay } from "@/lib/replay/types";

interface Notice {
  entryId: string;
  title: string;
}

interface State {
  replays: StoredReplay[];
  history: HistoryEntry[];
  session: Session;
  /** баннер «Новая сессия» на Overview */
  notice: Notice | null;
  hydrated: boolean;
  storageOk: boolean;
  queue: ImportItem[];
  settings: Settings;
  toast: string | null;
  newAnalyticsOpen: boolean;
  hydrate: () => Promise<void>;
  addReplay: (r: StoredReplay) => void;
  addMany: (list: StoredReplay[]) => void;
  removeReplay: (id: string) => void;
  removeReplays: (ids: string[]) => void;
  /** запоминает файл в журнале текущей сессии и планирует автосохранение истории */
  logFile: (f: HistoryFile) => void;
  /** «Сохранить в историю»: текущая статистика остаётся, запись получает снимок */
  saveToHistory: () => HistoryEntry | null;
  /** «Новая аналитика»: текущая статистика уходит в историю и очищается */
  newAnalytics: () => void;
  /** «Очистить»: убирает только текущую аналитику, история остаётся */
  clearCurrent: () => void;
  /** «Очистить всё»: единственное действие, которое стирает и историю */
  clearAll: () => void;
  /** запись истории при закрытии вкладки (лучшее усилие) */
  flushPending: () => void;
  renameEntry: (id: string, title: string) => void;
  removeEntry: (id: string) => void;
  clearHistory: () => void;
  addEntries: (list: HistoryEntry[]) => number;
  dismissNotice: () => void;
  setNewAnalyticsOpen: (open: boolean) => void;
  enqueue: (items: ImportItem[]) => void;
  updateItem: (id: string, patch: Partial<ImportItem>) => void;
  removeItem: (id: string) => void;
  removeItems: (ids: string[]) => void;
  clearFinished: () => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  replaceSettings: (s: Settings) => void;
  showToast: (msg: string | null) => void;
}

const THEME_KEY = "mtanalyzer-theme";
export const PENDING_KEY = "mtanalyzer-pending";
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let sessionTimer: ReturnType<typeof setTimeout> | undefined;
let autosaveTimer: ReturnType<typeof setTimeout> | undefined;

function safe<T>(p: Promise<T>, fail: () => void) {
  p.catch(fail);
}

const isEntry = (v: unknown): v is HistoryEntry =>
  typeof v === "object" && v !== null && typeof (v as HistoryEntry).id === "string" &&
  typeof (v as HistoryEntry).title === "string" && Array.isArray((v as HistoryEntry).files);

function readPending(): HistoryEntry | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    const entry = raw ? (JSON.parse(raw) as { entry?: unknown }).entry : null;
    return isEntry(entry) ? entry : null;
  } catch {
    return null;
  }
}

export const useStore = create<State>((set, get) => {
  const storageFailed = () => set({ storageOk: false, toast: tr(get().settings.lang, "Не удалось сохранить данные в браузере") });
  const persistOn = () => get().settings.persist;
  const persistSettings = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => safe(storage.saveSettings(get().settings), storageFailed), 300);
  };
  const persistSession = () => {
    if (!persistOn()) return;
    clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => safe(storage.saveSession(get().session), storageFailed), 300);
  };
  const fresh = () => newSession(Date.now());

  /** Создаёт или обновляет запись истории для текущей сессии. */
  const upsertCurrent = (manual: boolean): HistoryEntry | null => {
    const s = get();
    if (s.replays.length === 0 && s.session.files.length === 0) return null;
    const existing = s.history.find((h) => h.id === s.session.entryId) ?? null;
    const entry = buildEntry({ existing, replays: s.replays, files: s.session.files, settings: s.settings, manual, now: Date.now() });
    set((st) => ({ history: [...st.history.filter((h) => h.id !== entry.id), entry], session: { ...st.session, entryId: entry.id } }));
    if (persistOn()) safe(storage.putEntry(entry), storageFailed);
    persistSession();
    return entry;
  };
  /** Первый слой автосохранения: запись и снимок обновляются после каждой загрузки (пачка файлов даёт одно обновление). */
  const scheduleAutosave = () => {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => { if (get().settings.autoSave) upsertCurrent(false); }, 400);
  };
  const resetSession = () => {
    set({ replays: [], queue: [], session: fresh() });
    if (persistOn()) {
      safe(storage.clearReplays(), storageFailed);
      persistSession();
    }
  };

  return {
    replays: [],
    history: [],
    session: fresh(),
    notice: null,
    hydrated: false,
    storageOk: true,
    queue: [],
    settings: DEFAULT_SETTINGS,
    toast: null,
    newAnalyticsOpen: false,

    hydrate: async () => {
      if (get().hydrated) return;
      try {
        const [settings, replays, session, history] = await Promise.all([
          storage.loadSettings(), storage.loadAll(), storage.loadSession(), storage.loadHistory(),
        ]);
        const pending = readPending();
        const keep = settings.persist;
        const r = restoreOnStart({
          settings, replays: keep ? replays : [], session: keep ? session : null,
          history: keep ? history : [], pending: keep ? pending : null, now: Date.now(),
        });
        set({ settings, replays: r.replays, session: r.session, history: r.history, notice: r.notice, hydrated: true });
        if (keep) {
          if (r.changed.length) safe(storage.putEntries(r.changed), storageFailed);
          if (replays.length > 0 && r.replays.length === 0) safe(storage.clearReplays(), storageFailed);
          safe(storage.saveSession(r.session), storageFailed);
        }
      } catch {
        set({ hydrated: true, storageOk: false });
      }
    },

    addReplay: (r) => {
      set((s) => ({ replays: [...s.replays, r] }));
      if (persistOn()) safe(storage.putReplay(r), storageFailed);
    },
    addMany: (list) => {
      const files: HistoryFile[] = list.map((r) => ({
        fileName: r.fileName, status: r.hasResults ? "done" : "noResults", mode: r.mode, replayId: r.id,
      }));
      set((s) => ({ replays: [...s.replays, ...list], session: { ...s.session, files: [...s.session.files, ...files] } }));
      if (persistOn()) safe(storage.putMany(list), storageFailed);
      persistSession();
      scheduleAutosave();
    },
    removeReplay: (id) => get().removeReplays([id]),
    removeReplays: (ids) => {
      const gone = new Set(ids);
      set((s) => ({
        replays: s.replays.filter((r) => !gone.has(r.id)),
        session: { ...s.session, files: s.session.files.map((f) => (f.replayId && gone.has(f.replayId) ? { ...f, removed: true } : f)) },
      }));
      if (persistOn()) ids.forEach((id) => safe(storage.deleteReplay(id), storageFailed));
      persistSession();
      scheduleAutosave();
    },
    logFile: (f) => {
      set((s) => ({ session: { ...s.session, files: [...s.session.files, f] } }));
      persistSession();
      scheduleAutosave();
    },

    saveToHistory: () => {
      clearTimeout(autosaveTimer);
      return upsertCurrent(true);
    },
    newAnalytics: () => {
      clearTimeout(autosaveTimer);
      const entry = upsertCurrent(false);
      resetSession();
      set({ notice: entry ? { entryId: entry.id, title: entry.title } : null });
    },
    clearCurrent: () => {
      clearTimeout(autosaveTimer);
      resetSession();
      set({ notice: null });
    },
    clearAll: () => {
      clearTimeout(autosaveTimer);
      set({ replays: [], history: [], queue: [], session: fresh(), notice: null });
      safe(storage.clearEverything(), storageFailed);
      try { localStorage.removeItem(PENDING_KEY); } catch { /* недоступно */ }
    },
    flushPending: () => {
      const s = get();
      if (!s.hydrated || !s.settings.autoSave) return;
      clearTimeout(autosaveTimer);
      const entry = upsertCurrent(false);
      // запись в IndexedDB при закрытии вкладки может не завершиться, поэтому копия идёт ещё и в localStorage
      if (entry && s.settings.persist) {
        try { localStorage.setItem(PENDING_KEY, JSON.stringify({ entry })); } catch { /* недоступно */ }
      }
    },

    renameEntry: (id, title) => {
      const t = title.trim();
      if (!t) return;
      const entry = get().history.find((h) => h.id === id);
      if (!entry || entry.title === t) return;
      const next = { ...entry, title: t, titleKind: undefined, titleAt: undefined };
      set((s) => ({ history: s.history.map((h) => (h.id === id ? next : h)) }));
      if (persistOn()) safe(storage.putEntry(next), storageFailed);
    },
    removeEntry: (id) => {
      set((s) => ({
        history: s.history.filter((h) => h.id !== id),
        session: s.session.entryId === id ? { ...s.session, entryId: null } : s.session,
        notice: s.notice?.entryId === id ? null : s.notice,
      }));
      if (persistOn()) { safe(storage.deleteEntry(id), storageFailed); persistSession(); }
    },
    clearHistory: () => {
      set((s) => ({ history: [], notice: null, session: { ...s.session, entryId: null } }));
      if (persistOn()) { safe(storage.clearHistory(), storageFailed); persistSession(); }
    },
    addEntries: (list) => {
      const have = new Set(get().history.map((h) => h.id));
      const added = list.filter((e) => !have.has(e.id));
      if (added.length === 0) return 0;
      set((s) => ({ history: [...s.history, ...added] }));
      if (persistOn()) safe(storage.putEntries(added), storageFailed);
      return added.length;
    },
    dismissNotice: () => set({ notice: null }),
    setNewAnalyticsOpen: (open) => set({ newAnalyticsOpen: open }),

    enqueue: (items) => set((s) => ({ queue: [...s.queue, ...items] })),
    updateItem: (id, patch) => set((s) => ({ queue: s.queue.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),
    removeItem: (id) => set((s) => ({ queue: s.queue.filter((q) => q.id !== id) })),
    removeItems: (ids) => {
      const gone = new Set(ids);
      set((s) => ({ queue: s.queue.filter((q) => !gone.has(q.id)) }));
    },
    clearFinished: () => set((s) => ({ queue: s.queue.filter((q) => q.status === "queued" || q.status === "processing") })),

    setSetting: (key, value) => {
      if (key === "mode") {
        const lock = lockedMode(get().replays);
        if (lock !== null && value !== lock) {
          set({ toast: tr(get().settings.lang, "Формат нельзя сменить, пока в аналитике есть реплеи. Очистите аналитику или начните новую.") });
          return;
        }
      }
      const prev = get().settings;
      const next = { ...prev, [key]: value };
      set({ settings: next });
      if (key === "theme") {
        try { localStorage.setItem(THEME_KEY, String(value)); } catch { /* недоступно */ }
      }
      if (key === "persist") {
        if (value) {
          const s = get();
          safe(Promise.all([storage.putMany(s.replays), storage.putEntries(s.history), storage.saveSession(s.session)]), storageFailed);
        } else {
          safe(storage.clearEverything(), storageFailed);
          try { localStorage.removeItem(PENDING_KEY); } catch { /* недоступно */ }
        }
      }
      persistSettings();
    },
    replaceSettings: (s) => {
      set({ settings: s });
      try { localStorage.setItem(THEME_KEY, s.theme); } catch { /* недоступно */ }
      persistSettings();
    },
    showToast: (msg) => set({ toast: msg }),
  };
});

export const selectMode = (s: State) => s.settings.mode;
