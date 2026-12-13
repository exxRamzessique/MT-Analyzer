"use client";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

/**
 * «Новая аналитика»: всегда ведёт на Import. Если аналитика пуста, новая сессия начинается сразу,
 * иначе открывается окно подтверждения.
 */
export function useNewAnalytics() {
  const router = useRouter();
  const setOpen = useStore((s) => s.setNewAnalyticsOpen);
  const newAnalytics = useStore((s) => s.newAnalytics);
  return () => {
    const s = useStore.getState();
    router.push("/import");
    if (s.replays.length === 0 && s.session.files.length === 0) newAnalytics();
    else setOpen(true);
  };
}
