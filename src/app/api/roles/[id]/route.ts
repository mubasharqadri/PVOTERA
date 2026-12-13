import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { roles, rolePermissions, users } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sanitizePermissions, type RolePayload } from "@/lib/role-utils";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("roles", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [role] = await db.select().from(roles).where(eq(roles.id, id));
  if (!role) return NextResponse.json({ ok: false, error: "Role not found." }, { status: 404 });
  if (role.isSystem) return NextResponse.json({ ok: false, error: "The system Administrator role is immutable." }, { status: 422 });
  const body = (await req.json().catch(() => null)) as RolePayload | null;
  const name = (body?.name ?? role.name).trim().slice(0, 60);
  if (!name) return NextResponse.json({ ok: false, error: "Role name is required." }, { status: 422 });
  const dup = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, name));
  if (dup[0] && dup[0].id !== id) return NextResponse.json({ ok: false, error: "A role with this name already exists." }, { status: 422 });
  const perms = sanitizePermissions(body?.permissions);
  await db.update(roles).set({ name, description: (body?.description ?? role.description).trim().slice(0, 300) }).where(eq(roles.id, id));
  await db.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
  for (const p of perms) await db.insert(rolePermissions).values({ roleId: id, ...p });
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "ROLE_UPDATE",
    entity: "role",
    entityId: id,
    details: { name, matrix: perms.map((p) => `${p.menuKey}:${[p.canView && "V", p.canAdd && "A", p.canEdit && "U", p.canDelete && "D", p.canPrint && "P", p.canExport && "E", p.canImport && "I"].filter(Boolean).join("")}`) },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("roles", "delete");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [role] = await db.select().from(roles).where(eq(roles.id, id));
  if (!role) return NextResponse.json({ ok: false, error: "Role not found." }, { status: 404 });
  if (role.isSystem) return NextResponse.json({ ok: false, error: "The system Administrator role cannot be deleted." }, { status: 422 });
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users).where(eq(users.roleId, id));
  if (count > 0) return NextResponse.json({ ok: false, error: `${count} user(s) still hold this role. Reassign them first.` }, { status: 422 });
  await db.delete(roles).where(eq(roles.id, id));
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "ROLE_DELETE", entity: "role", entityId: id, details: { name: role.name } });
  return NextResponse.json({ ok: true });
}
