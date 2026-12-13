import { db } from "@/db";
import { sql } from "drizzle-orm";
import { ensureBootstrap } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
  } catch {
    return Response.json({ ok: false, error: "database unavailable" }, { status: 500 });
  }
  // First-run seeding (idempotent). Tolerates a not-yet-migrated schema so
  // the platform healthcheck can pass before `drizzle-kit push` is run.
  try {
    await ensureBootstrap();
  } catch {
    /* schema not pushed yet — seeding will run on next request */
  }
  return Response.json({ ok: true, service: "Paradise VoteRoll", time: new Date().toISOString() });
}
