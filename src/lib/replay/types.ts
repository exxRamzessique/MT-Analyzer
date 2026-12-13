export type Mode = 7 | 15;

export interface ReplayPlayer {
  vehicleId: string;
  accountId: number | null;
  name: string;
  clan: string;
  team: number;
  tank: string;
  tankRaw: string;
  damage: number | null;
  /** null, пока поле выживаемости не подтверждено на реальных реплеях */
  survived: boolean | null;
}

export interface ParsedReplay {
  id: string;
  hash: string;
  fileName: string;
  map: string;
  mapTech: string;
  recorder: string;
  recorderTeam: number | null;
  winnerTeam: number | null;
  dateTime: string;
  timestamp: number;
  version: string;
  hasResults: boolean;
  players: ReplayPlayer[];
}

export interface StoredReplay extends ParsedReplay {
  mode: Mode;
  addedAt: number;
}

export type ImportStatus = "queued" | "processing" | "done" | "noResults" | "rejected" | "error" | "review";

export interface ImportItem {
  id: string;
  fileName: string;
  size: number;
  status: ImportStatus;
  reason?: string;
  /** id сохранённого реплея: нужен, чтобы удаление из сводки убирало бой и из статистики */
  replayId?: string;
  /** режим, определённый по составу команд (null, если не удалось определить) */
  mode?: Mode | null;
}

export interface Settings {
  theme: "dark" | "light" | "system";
  density: "compact" | "normal";
  showNoResults: boolean;
  showOpponentClan: boolean;
  highlightBest: boolean;
  defaultScale: number;
  adaptiveScale: boolean;
  showAvgLine: boolean;
  animations: boolean;
  persist: boolean;
  /** обновлять запись истории и снимок после каждой загрузки */
  autoSave: boolean;
  /** при запуске прошлая сессия уходит в историю, статистика начинается с нуля */
  cleanStart: boolean;
  /** язык интерфейса */
  lang: "ru" | "en" | "uk";
  mode: Mode;
  clan: string | null;
  onlyClan: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  density: "normal",
  showNoResults: true,
  showOpponentClan: true,
  highlightBest: true,
  defaultScale: 100,
  adaptiveScale: true,
  showAvgLine: true,
  animations: true,
  persist: true,
  autoSave: true,
  cleanStart: true,
  lang: "ru",
  mode: 7,
  clan: null,
  onlyClan: false,
};
