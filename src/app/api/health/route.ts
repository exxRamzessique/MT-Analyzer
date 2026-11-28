import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  // База подключается только при самом запросе, чтобы сборка и запуск
  // не требовали DATABASE_URL (анализатор работает целиком в браузере).
  if (!process.env.DATABASE_URL) {
    return Response.json({ ok: true, db: "not configured" });
  }
  try {
    const { db } = await import("@/db");
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: "ok" });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
