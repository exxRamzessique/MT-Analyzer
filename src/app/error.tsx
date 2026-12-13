"use client";
import { useT } from "@/lib/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <div className="grid place-items-center py-24 text-center">
      <div>
        <h1 className="text-xl font-bold">{t("Что-то пошло не так")}</h1>
        <p className="mt-2 text-xs text-mute">{t("Загруженные данные остались в браузере.")}</p>
        <button type="button" onClick={reset} className="mt-5 rounded-md bg-accent px-4 py-2 text-xs font-bold text-on-accent">
          {t("Перезагрузить экран")}
        </button>
      </div>
    </div>
  );
}
