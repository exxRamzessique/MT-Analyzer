import { detectMode } from "./mode";
import type { ImportStatus, Mode, ParsedReplay } from "./types";

export interface Classification {
  status: ImportStatus;
  reason?: string;
  mode: Mode | null;
}

/** Решает, что делать с разобранным реплеем. Порядок проверок важен. */
export function classifyReplay(r: ParsedReplay, selected: Mode): Classification {
  const mode = detectMode(r);
  if (mode === null) {
    return { status: "review", reason: "Не удалось однозначно определить режим (7×7 или 15×15)", mode };
  }
  if (mode !== selected) {
    return { status: "rejected", reason: `Реплей ${mode}×${mode}, выбран режим ${selected}×${selected}`, mode };
  }
  if (!r.hasResults) {
    return { status: "noResults", reason: "Реплей распознан, но итогов боя в файле нет", mode };
  }
  return { status: "done", mode };
}
