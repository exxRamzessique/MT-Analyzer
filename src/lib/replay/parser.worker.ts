import { parseReplay } from "./parser";
import type { ParsedReplay } from "./types";

export type WorkerRequest = { id: string; buffer: ArrayBuffer; fileName: string; hash: string };
export type WorkerResponse = { id: string; replay: ParsedReplay } | { id: string; error: string };

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id, buffer, fileName, hash } = e.data;
  try {
    const replay = parseReplay(buffer, fileName, hash);
    (self as unknown as Worker).postMessage({ id, replay } satisfies WorkerResponse);
  } catch (err) {
    const error = err instanceof Error ? err.message : "Не удалось прочитать данные боя из реплея";
    (self as unknown as Worker).postMessage({ id, error } satisfies WorkerResponse);
  }
};
