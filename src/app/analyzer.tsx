"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseReplay, type ParsedReplay } from "@/lib/replay";
import { buildReport, listClans, reportToCsv, type Mode } from "@/lib/report";

const fmt = (n: number) => n.toLocaleString("ru-RU");

function Emblem() {
  return (
      <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden>
        <polygon points="24,2 44,13 44,35 24,46 4,35 4,13" fill="none" stroke="#d6a936" strokeWidth="2" />
        <polygon points="24,8 39,16 39,32 24,40 9,32 9,16" fill="#d6a936" fillOpacity="0.1" stroke="#d6a936" strokeOpacity="0.4" />
        <path d="M24 14l2.8 6 6.5.7-4.9 4.4 1.4 6.4L24 28.2l-5.8 3.3 1.4-6.4-4.9-4.4 6.5-.7z" fill="#d6a936" />
      </svg>
  );
}

export default function Analyzer() {
  const [replays, setReplays] = useState<ParsedReplay[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>(7);
  const [clanChoice, setClanChoice] = useState<string>("");
  const [onlyClan, setOnlyClan] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setLoading(true);
    const ok: ParsedReplay[] = [];
    const errs: string[] = [];
    for (const f of list) {
      try {
        const buf = await f.arrayBuffer();
        ok.push(parseReplay(buf, f.name));
      } catch (e) {
        errs.push(`${f.name}: ${e instanceof Error ? e.message : "ошибка чтения"}`);
      }
    }
    setReplays((prev) => {
      const names = new Set(prev.map((p) => p.fileName + p.dateTime));
      const merged = [...prev, ...ok.filter((o) => !names.has(o.fileName + o.dateTime))];
      return merged.sort((a, b) => a.timestamp - b.timestamp);
    });
    setErrors(errs);
    setLoading(false);
  }, []);

  const clans = useMemo(() => listClans(replays), [replays]);
  const clan = clanChoice && clans.includes(clanChoice) ? clanChoice : clans[0] ?? "";

  const report = useMemo(
      () => (replays.length && clan ? buildReport(replays, clan, onlyClan, mode) : null),
      [replays, clan, onlyClan, mode],
  );

  const downloadCsv = () => {
    if (!report) return;
    const blob = new Blob([reportToCsv(report)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mt-stats-${report.clan}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxDamage = useMemo(() => {
    let m = 0;
    report?.rows.forEach((r) => r.cells.forEach((c) => c && c.damage && c.damage > m && (m = c.damage)));
    return m;
  }, [report]);

  const wins = report ? report.battles.filter((b) => b.result === "win").length : 0;
  const known = report ? report.battles.filter((b) => b.result !== "unknown").length : 0;
  const winPct = known ? Math.round((wins / known) * 100) : null;

  const askDeleteBattle = (r: ParsedReplay) => setConfirm({ kind: "battle", id: r.id, label: `${r.map}${r.dateTime ? ` · ${r.dateTime}` : ""}` });

  const runConfirmed = () => {
    if (!confirm) return;
    if (confirm.kind === "all") {
      setReplays([]);
      setErrors([]);
    } else {
      setReplays((prev) => prev.filter((x) => x.id !== confirm.id));
    }
    setConfirm(null);
  };

  useEffect(() => {
    if (!confirm) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setConfirm(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm]);

  return (
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-8">
        <header className="mb-8 flex items-center gap-4 border-b border-line pb-6">
          <Emblem />
          <div>
            <p className="label text-gold">Мир танков · Анализ реплеев</p>
            <h1 className="text-3xl font-bold uppercase tracking-wide text-ink sm:text-4xl">Боевая сводка</h1>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              onClick={() => inputRef.current?.click()}
              className="panel cursor-pointer"
              style={dragging ? { background: "#211e12", borderColor: "#d6a936" } : undefined}
          >
            <input
                ref={inputRef}
                type="file"
                multiple
                accept=".mtreplay,.wotreplay"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = "";
                }}
            />
            <div className="m-4 flex min-h-[170px] flex-col items-center justify-center border border-dashed border-line px-4 py-8 text-center transition hover:border-gold">
              <svg viewBox="0 0 24 24" className="h-9 w-9 text-gold" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v4h16v-4" strokeLinecap="square" />
              </svg>
              <p className="mt-3 text-lg font-semibold uppercase tracking-wider">
                {loading ? "Чтение реплеев…" : "Загрузить реплеи"}
              </p>
              <p className="mt-1 text-sm text-mute">Перетащите файлы .mtreplay сюда или нажмите для выбора</p>
            </div>
          </div>

          <div className="panel space-y-5 p-5">
            <div>
              <p className="label mb-2">Формат боёв</p>
              <div className="grid grid-cols-2 gap-2">
                {([7, 15] as Mode[]).map((m) => (
                    <button
                        key={m}
                        onClick={() => setMode(m)}
                        className={`btn px-3 py-2.5 ${
                            mode === m ? "bg-gold text-bg" : "bg-raise text-ink hover:bg-line"
                        }`}
                    >
                      {m} на {m}
                    </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label mb-2 block">Клан</label>
              <select
                  value={clan}
                  onChange={(e) => setClanChoice(e.target.value)}
                  disabled={!clans.length}
                  className="w-full border border-line bg-raise px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-gold disabled:opacity-50"
              >
                {clans.length === 0 && <option>— нет данных —</option>}
                {clans.map((c) => (
                    <option key={c} value={c}>
                      [{c}]
                    </option>
                ))}
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-ink">
              <input type="checkbox" checked={onlyClan} onChange={(e) => setOnlyClan(e.target.checked)} className="h-4 w-4 accent-[#d6a936]" />
              Только игроки этого клана
            </label>
          </div>
        </section>

        {errors.length > 0 && (
            <div className="mt-4 border-l-2 border-gold bg-panel p-4 text-sm text-ink">
              {errors.map((e) => (
                  <p key={e}>
                    <span className="text-gold">✕</span> {e}
                  </p>
              ))}
            </div>
        )}

        {replays.length > 0 && (
            <section className="mt-4 border border-line bg-panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="label">Загружено боёв: <span className="text-gold">{replays.length}</span></p>
                <button
                    onClick={() => setConfirm({ kind: "all" })}
                    className="btn flex items-center gap-2 bg-red-700 px-4 py-2 text-white hover:bg-red-600"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" strokeLinecap="square" />
                  </svg>
                  Очистить всё
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {replays.map((r, i) => (
                    <span key={r.id} className="flex items-center gap-2 border border-line bg-panel2 py-1 pl-2 pr-1 text-xs text-ink">
                <b className="grid h-5 w-5 place-items-center bg-gold text-[11px] text-bg">{i + 1}</b>
                      {r.map} <span className="text-mute">· {r.dateTime || r.fileName}</span>
                <button
                    onClick={() => askDeleteBattle(r)}
                    className="grid h-5 w-5 place-items-center text-mute hover:bg-gold hover:text-bg"
                    aria-label="Удалить"
                >
                  ×
                </button>
              </span>
                ))}
              </div>
            </section>
        )}

        {report && (
            <section className="mt-8">
              {report.warnings.length > 0 && (
                  <div className="mb-4 border-l-2 border-gold bg-panel p-4 text-sm text-ink">
                    {report.warnings.map((w) => (
                        <p key={w}>
                          <span className="text-gold">!</span> {w}
                        </p>
                    ))}
                  </div>
              )}

              <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="label">Клан</p>
                  <h2 className="text-3xl font-bold uppercase tracking-wide">
                    <span className="text-gold">[{report.clan}]</span>
                  </h2>
                </div>
                <div className="flex flex-wrap items-stretch gap-px bg-line">
                  <Stat label="Формат" value={`${mode}×${mode}`} />
                  <Stat label="Боёв" value={String(report.battles.length)} />
                  <Stat label="Победы" value={winPct !== null ? `${winPct}%` : "—"} sub={known ? `${wins} / ${known}` : undefined} accent />
                  <Stat label="Игроков" value={String(report.rows.length)} />
                </div>
                <button onClick={downloadCsv} className="btn bg-gold px-5 py-3 text-bg hover:bg-gold-hi">
                  Скачать CSV
                </button>
              </div>

              <div className="overflow-x-auto border border-line bg-panel">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                  <tr className="bg-bg">
                    <th rowSpan={2} className="label sticky left-0 z-30 w-[44px] min-w-[44px] max-w-[44px] bg-bg px-3 py-2 text-left">
                      #
                    </th>
                    <th rowSpan={2} className="label sticky left-[44px] z-30 min-w-[170px] border-r border-line bg-bg px-3 py-2 text-left shadow-[6px_0_8px_-4px_rgba(0,0,0,0.7)]">
                      Игрок
                    </th>
                    {report.battles.map((b, i) => (
                        <th key={b.replay.id} colSpan={2} className="relative min-w-[220px] border-l border-line px-8 py-3 text-center align-top">
                          <button
                              onClick={() => askDeleteBattle(b.replay)}
                              title="Удалить бой"
                              aria-label={`Удалить бой ${i + 1}`}
                              className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center text-base leading-none text-mute transition-colors hover:bg-red-600 hover:text-white focus-visible:bg-red-600 focus-visible:text-white"
                          >
                            ✕
                          </button>
                          <div className="label">Бой {i + 1}</div>
                          <div className="mt-0.5 text-base font-bold uppercase tracking-wide text-ink">{b.replay.map}</div>
                          <div className="text-xs font-semibold text-gold">[{report.clan}]</div>
                          {b.result !== "unknown" && (
                              <span
                                  className={`mt-1.5 inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                                      b.result === "win" ? "bg-gold text-bg" : "border border-mute text-mute"
                                  }`}
                              >
                          {b.result === "win" ? "Победа" : "Поражение"}
                        </span>
                          )}
                        </th>
                    ))}
                    <th colSpan={2} className="label border-l border-line px-3 py-2 text-center text-gold">
                      Итого
                    </th>
                  </tr>
                  <tr className="border-b border-gold/60 bg-bg">
                    {report.battles.map((b) => (
                        <SubHead key={b.replay.id} />
                    ))}
                    <th className="label border-l border-line px-2 py-1.5 text-right">Боёв</th>
                    <th className="label px-2 py-1.5 text-right">Средний</th>
                  </tr>
                  </thead>
                  <tbody>
                  {report.rows.map((row, idx) => {
                    const base = idx % 2 === 0 ? "bg-panel" : "bg-panel2";
                    return (
                        <tr key={row.name} className={`group ${base} [&>td]:border-t [&>td]:border-line/70`}>
                          <td className={`sticky left-0 z-20 w-[44px] min-w-[44px] max-w-[44px] px-3 py-2 text-xs ${base} group-hover:bg-raise ${idx < 3 ? "font-bold text-gold" : "text-mute"}`}>
                            {idx + 1}
                          </td>
                          <td className={`sticky left-[44px] z-20 border-r border-line px-3 py-2 font-semibold shadow-[6px_0_8px_-4px_rgba(0,0,0,0.7)] ${base} group-hover:bg-raise`}>
                            {row.name}
                            {row.clan && row.clan !== report.clan && <span className="ml-1 text-xs font-normal text-mute">[{row.clan}]</span>}
                          </td>
                          {row.cells.map((c, i) => (
                              <CellView key={i} cell={c} max={maxDamage} />
                          ))}
                          <td className="border-l border-line px-2 py-2 text-right tabular-nums text-mute">{row.played}</td>
                          <td className="px-2 py-2 text-right tabular-nums text-ink">{fmt(row.avg)}</td>
                        </tr>
                    );
                  })}
                  {report.rows.length === 0 && (
                      <tr>
                        <td colSpan={report.battles.length * 2 + 4} className="px-3 py-8 text-center text-mute">
                          Нет игроков для отображения
                        </td>
                      </tr>
                  )}
                  </tbody>
                </table>
              </div>
            </section>
        )}

        {!replays.length && !loading && (
            <div className="mt-12 text-center text-sm text-mute">
              <p>Данных пока нет. Загрузите реплеи, чтобы построить таблицу.</p>
              <p className="mt-1">Реплей нужно досмотреть до конца боя — иначе в нём не сохраняются итоги и урон.</p>
            </div>
        )}
        <ConfirmDialog state={confirm} count={replays.length} onCancel={() => setConfirm(null)} onConfirm={runConfirmed} />
      </div>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
      <div className="bg-panel px-4 py-2">
        <p className="label">{label}</p>
        <p className={`flex items-baseline gap-2 font-bold tabular-nums ${accent ? "text-gold" : "text-ink"}`}>
          <span className={accent ? "text-3xl leading-tight" : "text-lg"}>{value}</span>
          {sub && <span className="text-sm font-semibold text-mute">({sub})</span>}
        </p>
      </div>
  );
}

type ConfirmState = null | { kind: "all" } | { kind: "battle"; id: string; label: string };

function ConfirmDialog({ state, count, onCancel, onConfirm }: { state: ConfirmState; count: number; onCancel: () => void; onConfirm: () => void }) {
  if (!state) return null;
  const all = state.kind === "all";
  return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onCancel} role="dialog" aria-modal="true">
        <div className="panel w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
          <p className="label text-red-400">Подтверждение</p>
          <h3 className="mt-1 text-xl font-bold uppercase tracking-wide">{all ? "Очистить всё?" : "Удалить бой?"}</h3>
          <p className="mt-3 text-sm text-ink">
            {all
                ? `Будут удалены все загруженные бои (${count}). Чтобы вернуть данные, реплеи придётся загрузить заново.`
                : `Бой «${state.label}» пропадёт из таблицы. Чтобы вернуть его, реплей придётся загрузить заново.`}
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={onCancel} autoFocus className="btn bg-raise px-5 py-2.5 text-ink hover:bg-line">
              Отмена
            </button>
            <button onClick={onConfirm} className="btn bg-red-700 px-5 py-2.5 text-white hover:bg-red-600">
              {all ? "Очистить" : "Удалить"}
            </button>
          </div>
        </div>
      </div>
  );
}

function SubHead() {
  return (
      <>
        <th className="label border-l border-line px-2 py-1.5 text-left">Танк</th>
        <th className="label px-2 py-1.5 text-right">Урон</th>
      </>
  );
}

function CellView({ cell, max }: { cell: { tank: string; damage: number | null } | null; max: number }) {
  if (!cell) {
    return (
        <>
          <td className="border-l border-line px-2 py-2 text-line">—</td>
          <td className="px-2 py-2 text-right text-line">—</td>
        </>
    );
  }
  const pct = cell.damage && max ? Math.min(100, (cell.damage / max) * 100) : 0;
  return (
      <>
        <td className="border-l border-line px-2 py-2 text-mute">{cell.tank}</td>
        <td className="relative px-2 py-2 text-right font-semibold tabular-nums">
          <span className="absolute inset-y-1.5 right-0 bg-gold/15" style={{ width: `${pct}%` }} />
          <span className="absolute inset-y-1.5 right-0 w-0.5 bg-gold/70" style={{ display: pct ? "block" : "none" }} />
          <span className="relative">{cell.damage !== null ? fmt(cell.damage) : "—"}</span>
        </td>
      </>
  );
}
