import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { constituencies, voters, voteTransfers } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("constituencies", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [before] = await db.select().from(constituencies).where(eq(constituencies.id, id));
  if (!before) return NextResponse.json({ ok: false, error: "Constituency not found." }, { status: 404 });
  const body = (await req.json().catch(() => null)) as Record<string, string> | null;
  const code = (body?.code ?? before.code).trim().toUpperCase().slice(0, 20);
  const name = (body?.name ?? before.name).trim().slice(0, 120);
  if (!code || !name) return NextResponse.json({ ok: false, error: "Code and name are required." }, { status: 422 });
  const dup = await db.select({ id: constituencies.id }).from(constituencies).where(eq(constituencies.code, code));
  if (dup[0] && dup[0].id !== id) return NextResponse.json({ ok: false, error: `Code ${code} is already in use.` }, { status: 422 });
  await db
    .update(constituencies)
    .set({ code, name, type: body?.type === "Provincial" ? "Provincial" : "National", district: (body?.district ?? "").trim().slice(0, 80), province: (body?.province ?? "").trim().slice(0, 60) })
    .where(eq(constituencies.id, id));
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "UPDATE", entity: "constituency", entityId: id, details: { before: { code: before.code, name: before.name }, after: { code, name } } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("constituencies", "delete");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [before] = await db.select().from(constituencies).where(eq(constituencies.id, id));
  if (!before) return NextResponse.json({ ok: false, error: "Constituency not found." }, { status: 404 });
  const usageRes = await db.execute(
    sql`select ((select count(*) from ${voters} where ${voters.constituencyId} = ${id}) + (select count(*) from ${voteTransfers} where ${voteTransfers.fromConstituencyId} = ${id} or ${voteTransfers.toConstituencyId} = ${id}))::int as usage`,
  );
  const usage = Number(usageRes.rows[0]?.usage ?? 0);
  if (usage > 0) {
    return NextResponse.json({ ok: false, error: `Cannot delete: ${usage} voter/transfer record(s) reference this constituency. Transfer them first.` }, { status: 422 });
  }
  await db.delete(constituencies).where(eq(constituencies.id, id));
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "DELETE", entity: "constituency", entityId: id, details: { code: before.code, name: before.name } });
  return NextResponse.json({ ok: true });
}
