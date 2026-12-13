"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Segmented, Select } from "@/components/ui/controls";
import { useNewAnalytics } from "@/lib/hooks/useNewAnalytics";
import { LANGS, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { NewAnalyticsDialog } from "./NewAnalyticsDialog";

const NAV: { href: string; label: string; icon: IconName; match: string[] }[] = [
  { href: "/", label: "Overview", icon: "overview", match: ["/"] },
  { href: "/players", label: "Players", icon: "players", match: ["/players", "/player"] },
  { href: "/battles", label: "Battles", icon: "battles", match: ["/battles"] },
  { href: "/maps", label: "Maps & Vehicles", icon: "maps", match: ["/maps"] },
  { href: "/import", label: "Import", icon: "import", match: ["/import"] },
  { href: "/history", label: "History", icon: "history", match: ["/history"] },
];

function NavItem({ href, label, icon, active }: { href: string; label: string; icon: IconName; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} title={label}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors duration-300 max-[1100px]:justify-center max-[1100px]:px-0 ${
        active ? "bg-raise font-bold text-ink" : "text-mute hover:text-ink"}`}>
      <Icon name={icon} size={16} className={active ? "text-accent" : ""} />
      <span className="whitespace-nowrap max-[1100px]:hidden">{label}</span>
    </Link>
  );
}

function useResolvedTheme(): "dark" | "light" {
  const theme = useStore((s) => s.settings.theme);
  const [systemDark, setSystemDark] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return theme === "system" ? (systemDark ? "dark" : "light") : theme;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hydrate = useStore((s) => s.hydrate);
  const animations = useStore((s) => s.settings.animations);
  const setSetting = useStore((s) => s.setSetting);
  const toast = useStore((s) => s.toast);
  const showToast = useStore((s) => s.showToast);
  const startNew = useNewAnalytics();
  const t = useT();
  const lang = useStore((s) => s.settings.lang);
  const flushPending = useStore((s) => s.flushPending);
  const resolved = useResolvedTheme();

  useEffect(() => { void hydrate(); }, [hydrate]);
  const firstTheme = useRef(true);
  useEffect(() => {
    const el = document.documentElement;
    if (firstTheme.current) {
      firstTheme.current = false;
      el.dataset.theme = resolved;
      return;
    }
    // плавная смена темы: на время перехода включаем transition для всех элементов
    el.classList.add("theme-anim");
    el.dataset.theme = resolved;
    const t = setTimeout(() => el.classList.remove("theme-anim"), 650);
    return () => clearTimeout(t);
  }, [resolved]);
  useEffect(() => { document.documentElement.classList.toggle("no-motion", !animations); }, [animations]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // второй слой автосохранения: при закрытии или скрытии вкладки дописываем запись истории
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") flushPending(); };
    window.addEventListener("pagehide", flushPending);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", flushPending);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [flushPending]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => showToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast, showToast]);

  const isActive = (m: string[]) => m.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")));

  return (
    <div className="grid h-dvh grid-rows-[40px_1fr]">
      <header className="flex items-center justify-between border-b border-line bg-side px-4">
        <p className="text-[13px] font-bold tracking-[0.2em]"><span className="text-accent">MT</span>ANALYZER</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={startNew}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-line bg-raise px-3 text-[11px] font-bold transition-[filter,transform] duration-300 hover:brightness-110 active:scale-[0.98]">
            <Icon name="plus" size={12} className="text-accent" /> {t("Новая аналитика")}
          </button>
          <Select icon="globe" label="Язык страницы" value={lang} onChange={(v) => setSetting("lang", v as typeof lang)} options={LANGS} />
          <Segmented size="sm" label="Тема" value={resolved} onChange={(v) => setSetting("theme", v)}
            options={[
              { value: "dark", label: <Icon name="moon" size={14} />, title: t("Тёмная тема") },
              { value: "light", label: <Icon name="sun" size={14} />, title: t("Светлая тема") },
            ]} />
        </div>
      </header>
      <div className="grid min-h-0 grid-cols-[192px_1fr] max-[1100px]:grid-cols-[56px_1fr]">
        <aside className="flex min-h-0 flex-col justify-between border-r border-line bg-side p-3 max-[1100px]:px-2">
          <nav aria-label={t("Основная навигация")} className="flex flex-col gap-1">
            {NAV.map((n) => <NavItem key={n.href} href={n.href} label={n.label} icon={n.icon} active={isActive(n.match)} />)}
          </nav>
          <div>
            <NavItem href="/settings" label="Settings" icon="settings" active={isActive(["/settings"])} />
            <p className="mt-2 px-3 text-[10px] text-mute max-[1100px]:hidden">v0.1</p>
          </div>
        </aside>
        <main className="min-h-0 overflow-y-auto p-4">
          <div key={pathname} className="page-in mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
      <NewAnalyticsDialog />
      {toast && (
        <div role="status" className="fixed bottom-4 right-4 z-50 rounded-lg border border-line bg-card px-4 py-3 text-xs shadow-[0_8px_24px_rgb(0_0_0/.35)]">
          {toast}
        </div>
      )}
    </div>
  );
}
