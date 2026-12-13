"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";
import { useT } from "@/lib/i18n";

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

/** Сегментированный переключатель: подсветка плавно «переезжает» к выбранному варианту. */
export function Segmented<T extends string | number>({
  options, value, onChange, label, size = "md", disabled = [], disabledHint, onBlocked,
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
  /** варианты, которые сейчас выбрать нельзя */
  disabled?: T[];
  disabledHint?: string;
  /** нажали на недоступный вариант: он не выбирается, переключатель «качается», а родитель показывает сообщение */
  onBlocked?: (v: T) => void;
}) {
  const t = useT();
  const [shake, setShake] = useState<T | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [ind, setInd] = useState<{ l: number; w: number } | null>(null);
  const idx = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[idx];
      if (!el) return;
      setInd((p) => (p && p.l === el.offsetLeft && p.w === el.offsetWidth ? p : { l: el.offsetLeft, w: el.offsetWidth }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [idx, options.length]);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : options.length - 1;
    for (let k = 1; k <= options.length; k++) {
      const o = options[(i + step * k) % options.length];
      if (!disabled.includes(o.value)) { onChange(o.value); break; }
    }
  };

  return (
    <div ref={box} role="radiogroup" aria-label={t(label)}
      className={`${shake !== null ? "shake " : ""}relative inline-flex shrink-0 items-stretch rounded-lg border border-line bg-raise p-0.5 ${size === "sm" ? "h-[30px]" : "h-[34px]"}`}>
      {ind && (
        <span aria-hidden="true" style={{ left: ind.l, width: ind.w }}
          className={`absolute bottom-0.5 top-0.5 rounded-md bg-accent transition-[left,width] duration-[380ms] ${EASE}`} />
      )}
      {options.map((o, i) => {
        const active = i === idx;
        const off = disabled.includes(o.value);
        return (
          <button key={String(o.value)} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={active}
            aria-disabled={off || undefined} aria-label={o.title} title={off ? t(disabledHint ?? "") : o.title}
            tabIndex={active ? 0 : -1} onKeyDown={(e) => onKey(e, i)}
            onClick={() => {
              if (!off) { onChange(o.value); return; }
              setShake(o.value);
              setTimeout(() => setShake(null), 460);
              onBlocked?.(o.value);
            }}
            className={`relative z-10 flex items-center rounded-md font-semibold transition-colors duration-300 ${size === "sm" ? "px-2.5 text-[11px]" : "px-3.5 text-xs"} ${
              off ? (shake === o.value ? "text-loss" : "text-mute/50") : active ? (ind ? "text-on-accent" : "bg-accent text-on-accent") : "text-mute hover:text-ink"}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Квадратик выбора: тот же, что в выезжающих меню. */
export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-md border transition-colors duration-200 ${checked ? "border-accent bg-accent text-on-accent" : "border-mute"}`}>
      {checked && <Icon name="check" size={12} />}
    </span>
  );
}

export function Checkbox({ checked, onChange, label, children }: { checked: boolean; onChange: () => void; label: string; children?: ReactNode }) {
  const t = useT();
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={children ? undefined : t(label)} onClick={onChange}
      className="-m-1.5 flex items-center gap-3 rounded-lg p-1.5 text-left transition-colors duration-200 hover:bg-raise">
      <CheckMark checked={checked} />
      {children}
    </button>
  );
}

/** Тумблер: дорожка 40×22, ползунок 16×16, отступ 3 px со всех сторон, ход строго 18 px. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useT();
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={t(label)} onClick={() => onChange(!checked)}
      className={`relative box-border h-[22px] w-10 shrink-0 rounded-full transition-colors duration-300 ${checked ? "bg-accent" : "bg-raise shadow-[inset_0_0_0_1px_var(--line)]"}`}>
      <span aria-hidden="true"
        className={`absolute left-[3px] top-[3px] h-4 w-4 rounded-full transition-[transform,background-color] duration-[320ms] ${EASE} ${checked ? "translate-x-[18px] bg-on-accent" : "translate-x-0 bg-mute"}`} />
    </button>
  );
}

type BtnVariant = "primary" | "secondary" | "danger" | "ghost";
/** Все кнопки одной высоты (34 px), чтобы ряды выглядели ровно. */
export function Button({
  variant = "secondary", className = "", children, ...rest
}: React.ComponentProps<"button"> & { variant?: BtnVariant }) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-accent text-on-accent hover:brightness-110",
    secondary: "border border-line bg-raise text-ink",
    danger: "bg-danger text-white",
    ghost: "text-mute hover:text-ink",
  };
  return (
    <button type="button" {...rest}
      className={`inline-flex h-[34px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-bold transition-[filter,transform,opacity,color] duration-300 active:scale-[0.98] disabled:opacity-50 ${v[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function SearchField({
  value, onChange, placeholder, className = "",
}: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const t = useT();
  return (
    <label className={`flex h-[34px] items-center gap-2 rounded-lg border border-line bg-card px-3 text-mute ${className}`}>
      <Icon name="search" size={14} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={t(placeholder)} aria-label={t(placeholder)}
        className="min-w-0 flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-mute" />
      {value && (
        <button type="button" aria-label={t("Очистить поиск")} onClick={() => onChange("")} className="transition-colors hover:text-ink">
          <Icon name="close" size={12} />
        </button>
      )}
    </label>
  );
}

interface Pos { left: number; right: number; top: number; width: number }

/** Выпадающая панель в портале: не обрезается контейнерами с overflow и закрывается по клику снаружи и Esc. */
function usePopover(open: boolean, close: () => void, align: "left" | "right" = "left", minW = 232) {
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (r) setPos({ left: r.left, right: r.right, top: r.bottom + 6, width: r.width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !trigger.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); trigger.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, close]);
  const w = pos ? Math.max(pos.width, minW) : minW;
  const style = pos
    ? { left: Math.max(8, Math.min(align === "right" ? pos.right - w : pos.left, window.innerWidth - w - 8)), top: pos.top, minWidth: w }
    : { visibility: "hidden" as const };
  return { trigger, panel, style };
}

const PANEL = "pop-in fixed z-[70] rounded-2xl border border-line bg-card p-1.5 shadow-[0_14px_36px_rgb(0_0_0/.38)]";
const TRIGGER = "flex h-[34px] min-w-0 items-center justify-between gap-2 rounded-lg border bg-card px-3 text-left text-xs transition-colors duration-300";

/** Выбор одного варианта: скруглённое меню вместо системного списка. */
export function Select({
  value, onChange, options, label, className = "", icon,
}: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string; className?: string; icon?: IconName }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { trigger, panel, style } = usePopover(open, () => setOpen(false), icon ? "right" : "left", icon ? 176 : 232);
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <>
      {icon ? (
        <button ref={trigger} type="button" aria-label={t(label)} title={t(label)} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className={`grid h-[30px] w-[34px] place-items-center rounded-lg border bg-raise transition-colors duration-300 ${open ? "border-accent text-accent" : "border-line text-mute hover:text-ink"} ${className}`}>
          <Icon name={icon} size={15} />
        </button>
      ) : (
        <button ref={trigger} type="button" aria-label={t(label)} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className={`${TRIGGER} ${open ? "border-accent" : "border-line"} ${className}`}>
          <span className="truncate">{t(current?.label ?? "")}</span>
          <Icon name="chevron" size={14} className={`shrink-0 text-mute transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
      )}
      {open && createPortal(
        <div ref={panel} role="listbox" aria-label={t(label)} style={style} className={PANEL}>
          <div className="fancy-scroll max-h-[280px] overflow-y-auto">
            {options.map((o) => {
              const on = o.value === value;
              return (
                <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => { onChange(o.value); close(); }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors duration-200 ${on ? "bg-raise font-bold text-accent" : "hover:bg-raise"}`}>
                  <span className="truncate">{t(o.label)}</span>
                  {on && <Icon name="check" size={14} />}
                </button>
              );
            })}
          </div>
        </div>, document.body)}
    </>
  );
}

/**
 * Выбор нескольких вариантов с квадратиками. Выбор копится в меню, а кнопка «Применить»
 * появляется, как только отмечен хотя бы один пункт.
 */
export function MultiSelect({
  value, onChange, options, label, className = "", searchable = false,
}: { value: string[]; onChange: (v: string[]) => void; options: { value: string; label: string }[]; label: string; className?: string; searchable?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(value);
  const [q, setQ] = useState("");
  const { trigger, panel, style } = usePopover(open, () => setOpen(false));
  const toggleOpen = () => { if (!open) { setDraft(value); setQ(""); } setOpen((o) => !o); };
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  const flip = (v: string) => setDraft((d) => (d.includes(v) ? d.filter((x) => x !== v) : [...d, v]));
  const apply = (v: string[]) => { onChange(v); setOpen(false); };
  const active = value.length > 0;
  return (
    <>
      <button ref={trigger} type="button" aria-label={t(label)} aria-haspopup="listbox" aria-expanded={open} onClick={toggleOpen}
        className={`${TRIGGER} ${open || active ? "border-accent" : "border-line"} ${className}`}>
        <span className="truncate">{t(label)}{active && <span className="num ml-1.5 rounded-md bg-accent px-1.5 text-[10px] font-bold text-on-accent">{value.length}</span>}</span>
        <Icon name="chevron" size={14} className={`shrink-0 text-mute transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && createPortal(
        <div ref={panel} role="listbox" aria-multiselectable="true" aria-label={t(label)} style={{ ...style, minWidth: Math.max(240, (style.minWidth as number) || 0) }} className={PANEL}>
          {(searchable || options.length > 8) && (
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Поиск")} aria-label={`${t("Поиск")}: ${t(label)}`}
              className="mb-1.5 h-8 w-full rounded-xl border border-line bg-raise px-3 text-xs outline-none placeholder:text-mute focus:border-accent" />
          )}
          <div className="fancy-scroll max-h-[240px] overflow-y-auto">
            {shown.length === 0 && <p className="px-3 py-3 text-center text-[11px] text-mute">{t("Ничего не найдено")}</p>}
            {shown.map((o) => {
              const on = draft.includes(o.value);
              return (
                <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => flip(o.value)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors duration-200 hover:bg-raise">
                  <CheckMark checked={on} />
                  <span className="truncate">{t(o.label)}</span>
                </button>
              );
            })}
          </div>
          <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${EASE} ${draft.length > 0 || active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden">
              <div className="flex items-center gap-2 pt-1.5">
                <button type="button" onClick={() => apply([])} className="h-8 rounded-xl px-3 text-[11px] font-bold text-mute transition-colors hover:text-ink">{t("Сбросить")}</button>
                {draft.length > 0 && (
                  <button type="button" onClick={() => apply(draft)}
                    className="pop-in ml-auto h-8 flex-1 rounded-xl bg-accent px-4 text-[11px] font-bold text-on-accent transition-[filter] hover:brightness-110">
                    {t("Применить")} · {draft.length}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}

export function Slider({
  min, max, step, value, onChange, label, disabled, className = "",
}: { min: number; max: number; step: number; value: number; onChange: (v: number) => void; label: string; disabled?: boolean; className?: string }) {
  const t = useT();
  return (
    <input type="range" min={min} max={max} step={step} value={value} aria-label={t(label)} tabIndex={disabled ? -1 : 0}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`range min-w-0 ${className}`} style={{ ["--p" as string]: `${((value - min) / (max - min)) * 100}%` }} />
  );
}

export function ConfirmDialog({
  open, title, text, confirmLabel, danger = true, onConfirm, onCancel, cancelLabel, eyebrow,
}: { cancelLabel?: string; eyebrow?: string; open: boolean; title: string; text: ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const t = useT();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Tab") {
        e.preventDefault();
        (document.activeElement === cancelRef.current ? confirmRef : cancelRef).current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fade-in fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-label={t(title)} onClick={(e) => e.stopPropagation()}
        className="pop-in w-full max-w-md rounded-lg border border-line bg-card p-6 shadow-[0_8px_24px_rgb(0_0_0/.35)]">
        <p className="caps text-loss">{eyebrow ?? t("Подтверждение")}</p>
        <h3 className="mt-1 text-xl font-bold">{t(title)}</h3>
        <div className="mt-3 text-sm text-mute">{text}</div>
        <div className="mt-6 flex justify-end gap-3">
          <Button ref={cancelRef} className="min-w-[96px]" onClick={onCancel}>{cancelLabel ?? t("Отмена")}</Button>
          <Button ref={confirmRef} className="min-w-[96px]" variant={danger ? "danger" : "primary"} onClick={onConfirm}>{t(confirmLabel)}</Button>
        </div>
      </div>
    </div>
  );
}
