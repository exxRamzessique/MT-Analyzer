import type { WorkerRequest, WorkerResponse } from "@/lib/replay/parser.worker";
import { classifyReplay } from "@/lib/replay/classify";
import type { ImportItem, ParsedReplay, StoredReplay } from "@/lib/replay/types";
import { useStore } from "@/lib/store";

const POOL_SIZE = 2;
const MAX_BYTES = 200 * 1024 * 1024;

async function sha256(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Pending = { resolve: (r: ParsedReplay) => void; reject: (e: Error) => void };

class ParserPool {
  private workers: Worker[] = [];
  private pending = new Map<string, Pending>();
  private idle: Worker[] = [];
  private waiting: (() => void)[] = [];

  private spawn(): Worker {
    const w = new Worker(new URL("./replay/parser.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const p = this.pending.get(e.data.id);
      this.pending.delete(e.data.id);
      this.release(w);
      if (!p) return;
      if ("error" in e.data) p.reject(new Error(e.data.error));
      else p.resolve(e.data.replay);
    };
    this.workers.push(w);
    return w;
  }

  private release(w: Worker) {
    const next = this.waiting.shift();
    if (next) next();
    else this.idle.push(w);
  }

  private async acquire(): Promise<Worker> {
    const free = this.idle.pop();
    if (free) return free;
    if (this.workers.length < POOL_SIZE) return this.spawn();
    await new Promise<void>((r) => this.waiting.push(r));
    return this.idle.pop() ?? this.spawn();
  }

  async parse(buffer: ArrayBuffer, fileName: string, hash: string, id: string): Promise<ParsedReplay> {
    const w = await this.acquire();
    return new Promise<ParsedReplay>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      w.postMessage({ id, buffer, fileName, hash } satisfies WorkerRequest, [buffer]);
    });
  }
}

let pool: ParserPool | null = null;
const inFlight = new Set<string>();

async function processFile(item: ImportItem, file: File): Promise<void> {
  const st = useStore.getState;
  const update = (patch: Partial<ImportItem>) => st().updateItem(item.id, patch);
  update({ status: "processing" });
  try {
    if (file.size > MAX_BYTES) {
      update({ status: "error", reason: "Файл слишком большой для реплея" });
      return;
    }
    const buf = await file.arrayBuffer();
    const hash = await sha256(buf);
    if (inFlight.has(hash) || st().replays.some((r) => r.hash === hash)) {
      update({ status: "rejected", reason: "Реплей уже загружен" });
      return;
    }
    inFlight.add(hash);
    pool ??= new ParserPool();
    let parsed: ParsedReplay;
    try {
      parsed = await pool.parse(buf, file.name, hash, item.id);
    } catch (e) {
      inFlight.delete(hash);
      update({ status: "error", reason: e instanceof Error ? e.message : "Не удалось прочитать реплей" });
      st().logFile({ fileName: file.name, status: "error", mode: null });
      return;
    }
    const c = classifyReplay(parsed, st().settings.mode);
    let replayId: string | undefined;
    if (c.status === "done" || c.status === "noResults") {
      const stored: StoredReplay = { ...parsed, mode: c.mode!, addedAt: Date.now() };
      st().addReplay(stored);
      replayId = stored.id;
    }
    inFlight.delete(hash);
    update({ status: c.status, reason: c.reason, replayId, mode: c.mode });
    st().logFile({ fileName: file.name, status: c.status, mode: c.mode, replayId });
  } catch {
    update({ status: "error", reason: "Не удалось обработать файл" });
    st().logFile({ fileName: file.name, status: "error", mode: null });
  }
}

/** Ставит файлы в очередь и обрабатывает их (до двух параллельно, разбор в воркерах). */
export function importFiles(files: File[]): void {
  const items: ImportItem[] = files.map((f, i) => ({
    id: `${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 7)}`,
    fileName: f.name,
    size: f.size,
    status: "queued",
  }));
  useStore.getState().enqueue(items);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      await processFile(items[i], files[i]);
    }
  };
  void Promise.all(Array.from({ length: Math.min(POOL_SIZE, items.length) }, run));
}
