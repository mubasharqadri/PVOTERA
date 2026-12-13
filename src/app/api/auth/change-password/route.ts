import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession, hashPassword, verifyPassword, passwordPolicyError } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { current?: string; next?: string } | null;
  const current = body?.current ?? "";
  const next = body?.next ?? "";
  const policy = passwordPolicyError(next);
  if (policy) return NextResponse.json({ ok: false, error: policy }, { status: 422 });
  const [u] = await db.select().from(users).where(eq(users.id, session.userId));
  if (!u || !(await verifyPassword(current, u.passwordHash))) {
    return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 403 });
  }
  await db.update(users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(users.id, u.id));
  await logAudit({ userId: u.id, username: u.username, action: "PASSWORD_CHANGE", entity: "user", entityId: u.id });
  return NextResponse.json({ ok: true });
}
