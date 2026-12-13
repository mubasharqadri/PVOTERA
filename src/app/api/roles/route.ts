import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { roles, rolePermissions, users } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sanitizePermissions, type RolePayload } from "@/lib/role-utils";

export async function GET() {
  const auth = await apiAuth("roles", "view");
  if (auth instanceof NextResponse) return auth;
  const roleRows = await db
    .select({ r: roles, userCount: sql<number>`(select count(*) from ${users} where ${users.roleId} = ${roles.id})::int` })
    .from(roles)
    .orderBy(roles.id);
  const permRows = await db.select().from(rolePermissions);
  return NextResponse.json({
    ok: true,
    rows: roleRows.map(({ r, userCount }) => ({
      ...r,
      userCount,
      permissions: permRows.filter((p) => p.roleId === r.id),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await apiAuth("roles", "add");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as RolePayload | null;
  const name = (body?.name ?? "").trim().slice(0, 60);
  if (!name) return NextResponse.json({ ok: false, error: "Role name is required." }, { status: 422 });
  if (name.toLowerCase() === "administrator") return NextResponse.json({ ok: false, error: "The Administrator role name is reserved." }, { status: 422 });
  const dup = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, name));
  if (dup[0]) return NextResponse.json({ ok: false, error: "A role with this name already exists." }, { status: 422 });
  const perms = sanitizePermissions(body?.permissions);
  const [row] = await db
    .insert(roles)
    .values({ name, description: (body?.description ?? "").trim().slice(0, 300) })
    .returning({ id: roles.id });
  for (const p of perms) await db.insert(rolePermissions).values({ roleId: row.id, ...p });
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "ROLE_CREATE", entity: "role", entityId: row.id, details: { name, granted: perms.filter((p) => p.canView).map((p) => p.menuKey) } });
  return NextResponse.json({ ok: true, id: row.id });
}
