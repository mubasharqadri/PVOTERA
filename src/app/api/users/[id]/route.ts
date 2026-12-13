import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { users, roles } from "@/db/schema";
import { and, eq, ne, sql } from "drizzle-orm";
import { apiAuth, hashPassword, passwordPolicyError } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

async function activeAdminCount(excludeId: number): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(and(eq(roles.isSystem, true), eq(users.isActive, true), ne(users.id, excludeId)));
  return count;
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("users", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [target] = await db.select().from(users).where(eq(users.id, id));
  if (!target) return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const fullName = String(body?.fullName ?? target.fullName).trim().slice(0, 120);
  const email = String(body?.email ?? target.email).trim().slice(0, 160);
  const roleId = body?.roleId !== undefined ? Number(body.roleId) : target.roleId;
  const isActive = body?.isActive !== undefined ? body.isActive === true : target.isActive;
  const password = typeof body?.password === "string" && body.password ? body.password : null;

  if (!fullName) return NextResponse.json({ ok: false, error: "Full name is required." }, { status: 422 });
  const [role] = await db.select().from(roles).where(eq(roles.id, roleId));
  if (!role) return NextResponse.json({ ok: false, error: "Select a valid role." }, { status: 422 });
  if (id === auth.user.userId && !isActive)
    return NextResponse.json({ ok: false, error: "You cannot deactivate your own account." }, { status: 422 });
  if (id === auth.user.userId && roleId !== target.roleId)
    return NextResponse.json({ ok: false, error: "You cannot change your own role." }, { status: 422 });

  const [targetRole] = await db.select().from(roles).where(eq(roles.id, target.roleId));
  const losesAdmin = targetRole?.isSystem && target.isActive && (!role.isSystem || !isActive);
  if (losesAdmin && (await activeAdminCount(id)) === 0)
    return NextResponse.json({ ok: false, error: "This is the last active administrator — the system must keep at least one." }, { status: 422 });

  if (password) {
    const policy = passwordPolicyError(password);
    if (policy) return NextResponse.json({ ok: false, error: policy }, { status: 422 });
  }

  await db
    .update(users)
    .set({
      fullName, email, roleId, isActive,
      updatedAt: new Date(),
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
    })
    .where(eq(users.id, id));
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "USER_UPDATE",
    entity: "user",
    entityId: id,
    details: {
      username: target.username,
      changes: { fullName: [target.fullName, fullName], roleId: [target.roleId, roleId], isActive: [target.isActive, isActive] },
      passwordReset: Boolean(password),
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("users", "delete");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (id === auth.user.userId) return NextResponse.json({ ok: false, error: "You cannot delete your own account." }, { status: 422 });
  const [target] = await db.select().from(users).where(eq(users.id, id));
  if (!target) return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
  const [targetRole] = await db.select().from(roles).where(eq(roles.id, target.roleId));
  if (targetRole?.isSystem && target.isActive && (await activeAdminCount(id)) === 0)
    return NextResponse.json({ ok: false, error: "Cannot delete the last active administrator." }, { status: 422 });
  await db.delete(users).where(eq(users.id, id));
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "USER_DELETE", entity: "user", entityId: id, details: { username: target.username, fullName: target.fullName, role: targetRole?.name } });
  return NextResponse.json({ ok: true });
}
