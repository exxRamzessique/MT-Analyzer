import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Статистика боёв · Мир танков",
  description: "Сводная таблица по реплеям «Мира танков» (.mtreplay): карты, клан, игроки, танки и урон.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
