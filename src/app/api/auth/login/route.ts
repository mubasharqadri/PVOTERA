import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { users, roles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureBootstrap } from "@/lib/bootstrap";
import { verifyPassword, signSession, sessionCookieOptions } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { SESSION_COOKIE } from "@/lib/secret";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    await ensureBootstrap();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Database schema is not initialized. Run: npx drizzle-kit push (see Installation docs)." },
      { status: 500 },
    );
  }

  const body = (await req.json().catch(() => null)) as { username?: string; password?: string } | null;
  const username = (body?.username ?? "").trim().toLowerCase();
  const password = body?.password ?? "";
  if (!username || !password) {
    return NextResponse.json({ ok: false, error: "Username and password are required." }, { status: 400 });
  }

  const [u] = await db.select().from(users).where(eq(users.username, username));
  const fail = async (reason: string) => {
    await logAudit({ userId: u?.id, username, action: "LOGIN_FAILED", entity: "auth", details: { reason } });
    return NextResponse.json({ ok: false, error: "Invalid username or password." }, { status: 401 });
  };

  if (!u) return fail("unknown user");
  if (!u.isActive) return fail("account disabled");
  if (!(await verifyPassword(password, u.passwordHash))) return fail("bad password");

  const [role] = await db.select().from(roles).where(eq(roles.id, u.roleId));
  if (!role) return fail("role missing");

  const settings = await getSettings();
  const sessionUser = {
    userId: u.id,
    username: u.username,
    fullName: u.fullName,
    roleId: role.id,
    roleName: role.name,
    isAdmin: role.isSystem,
  };
  const token = await signSession(sessionUser, settings.sessionHours);
  const res = NextResponse.json({ ok: true, user: sessionUser });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(settings.sessionHours));
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await logAudit({ userId: u.id, username: u.username, action: "LOGIN", entity: "auth", details: { role: role.name } });
  return res;
}
