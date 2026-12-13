import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { constituencies, voters } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await apiAuth("constituencies", "view");
  if (auth instanceof NextResponse) return auth;
  const rows = await db
    .select({ c: constituencies, voterCount: sql<number>`count(${voters.id})::int` })
    .from(constituencies)
    .leftJoin(voters, eq(voters.constituencyId, constituencies.id))
    .groupBy(constituencies.id)
    .orderBy(constituencies.code);
  return NextResponse.json({ ok: true, rows: rows.map((r) => ({ ...r.c, voterCount: r.voterCount })) });
}

export async function POST(req: NextRequest) {
  const auth = await apiAuth("constituencies", "add");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, string> | null;
  const code = (body?.code ?? "").trim().toUpperCase().slice(0, 20);
  const name = (body?.name ?? "").trim().slice(0, 120);
  const type = body?.type === "Provincial" ? "Provincial" : "National";
  if (!code || !name) return NextResponse.json({ ok: false, error: "Code and name are required." }, { status: 422 });
  const dup = await db.select({ id: constituencies.id }).from(constituencies).where(eq(constituencies.code, code));
  if (dup[0]) return NextResponse.json({ ok: false, error: `Constituency code ${code} already exists.` }, { status: 422 });
  const [row] = await db
    .insert(constituencies)
    .values({ code, name, type, district: (body?.district ?? "").trim().slice(0, 80), province: (body?.province ?? "").trim().slice(0, 60) })
    .returning({ id: constituencies.id });
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "CREATE", entity: "constituency", entityId: row.id, details: { code, name, type } });
  return NextResponse.json({ ok: true, id: row.id });
}
