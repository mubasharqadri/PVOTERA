import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { users, roles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiAuth, hashPassword, passwordPolicyError } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await apiAuth("users", "view");
  if (auth instanceof NextResponse) return auth;
  const rows = await db
    .select({ u: users, roleName: roles.name, roleIsSystem: roles.isSystem })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .orderBy(users.id);
  const roleOptions = await db.select({ id: roles.id, name: roles.name }).from(roles).orderBy(roles.id);
  return NextResponse.json({
    ok: true,
    roles: roleOptions,
    rows: rows.map(({ u, roleName, roleIsSystem }) => ({
      id: u.id, username: u.username, fullName: u.fullName, email: u.email,
      roleId: u.roleId, roleName, roleIsSystem, isActive: u.isActive,
      lastLoginAt: u.lastLoginAt, createdAt: u.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await apiAuth("users", "add");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const username = String(body?.username ?? "").trim().toLowerCase();
  const fullName = String(body?.fullName ?? "").trim().slice(0, 120);
  const email = String(body?.email ?? "").trim().slice(0, 160);
  const password = String(body?.password ?? "");
  const roleId = Number(body?.roleId);
  if (!/^[a-z0-9._-]{3,50}$/.test(username))
    return NextResponse.json({ ok: false, error: "Username: 3–50 chars, letters/digits/dot/underscore/dash." }, { status: 422 });
  if (!fullName) return NextResponse.json({ ok: false, error: "Full name is required." }, { status: 422 });
  const policy = passwordPolicyError(password);
  if (policy) return NextResponse.json({ ok: false, error: policy }, { status: 422 });
  const [role] = await db.select().from(roles).where(eq(roles.id, roleId));
  if (!role) return NextResponse.json({ ok: false, error: "Select a valid role." }, { status: 422 });
  const dup = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (dup[0]) return NextResponse.json({ ok: false, error: "Username already exists." }, { status: 422 });
  const [row] = await db
    .insert(users)
    .values({ username, fullName, email, passwordHash: await hashPassword(password), roleId, isActive: body?.isActive !== false })
    .returning({ id: users.id });
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "USER_CREATE", entity: "user", entityId: row.id, details: { username, fullName, role: role.name } });
  return NextResponse.json({ ok: true, id: row.id });
}
