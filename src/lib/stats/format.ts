export const DASH = "—";

export function fmtInt(n: number | null | undefined): string {
  return n === null || n === undefined ? DASH : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " ");
}

export function fmtPct(v: number | null | undefined): string {
  return v === null || v === undefined ? DASH : `${Math.round(v * 100)}%`;
}
