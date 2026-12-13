import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { and, desc, eq, gte, lte, ilike, or, sql, type SQL } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await apiAuth("audit", "view");
  if (auth instanceof NextResponse) return auth;
  const sp = req.nextUrl.searchParams;
  const conds: SQL[] = [];
  const search = sp.get("search");
  if (search) conds.push(or(ilike(auditLogs.username, `%${search}%`), ilike(auditLogs.entity, `%${search}%`), ilike(auditLogs.entityId, `%${search}%`)) as SQL);
  const action = sp.get("action");
  if (action) conds.push(eq(auditLogs.action, action));
  const dateFrom = sp.get("dateFrom");
  if (dateFrom) conds.push(gte(auditLogs.createdAt, new Date(`${dateFrom}T00:00:00Z`)));
  const dateTo = sp.get("dateTo");
  if (dateTo) conds.push(lte(auditLogs.createdAt, new Date(`${dateTo}T23:59:59Z`)));
  const where = conds.length ? and(...conds) : undefined;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const pageSize = 25;
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(auditLogs).where(where);
  const rows = await db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.id)).limit(pageSize).offset((page - 1) * pageSize);
  const actions = await db.selectDistinct({ action: auditLogs.action }).from(auditLogs).orderBy(auditLogs.action);
  return NextResponse.json({ ok: true, rows, total: count, page, pageSize, actions: actions.map((a) => a.action) });
}
