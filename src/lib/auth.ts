import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { roles, rolePermissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE, DEFAULT_SESSION_HOURS, getSecret } from "@/lib/secret";
import { MENUS, emptyFlags, fullPerms, hasPerm, firstAllowedHref } from "@/lib/menus";
import type { Flag, PermMap } from "@/lib/menus";
import type { SessionUser } from "@/lib/types";

/* ── Passwords ─────────────────────────────────────────────────────────── */

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Minimum 8 characters with at least one letter and one digit. */
export function passwordPolicyError(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw))
    return "Password must contain at least one letter and one digit.";
  return null;
}

/* ── Session tokens ────────────────────────────────────────────────────── */

export function signSession(user: SessionUser, hours = DEFAULT_SESSION_HOURS): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("paradise-voteroll")
    .setExpirationTime(`${hours}h`)
    .sign(getSecret());
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { issuer: "paradise-voteroll" });
    const p = payload as unknown as SessionUser;
    if (typeof p.userId !== "number" || typeof p.username !== "string") return null;
    return p;
  } catch {
    return null;
  }
}

/* ── Permissions ───────────────────────────────────────────────────────── */

export async function getPerms(roleId: number): Promise<PermMap> {
  const roleRows = await db.select().from(roles).where(eq(roles.id, roleId));
  const role = roleRows[0];
  if (!role) return {};
  if (role.isSystem) return fullPerms();
  const rows = await db.select().from(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  const map: PermMap = {};
  for (const m of MENUS) map[m.key] = emptyFlags();
  for (const r of rows) {
    map[r.menuKey] = {
      view: r.canView,
      add: r.canAdd,
      edit: r.canEdit,
      delete: r.canDelete,
      print: r.canPrint,
      export: r.canExport,
      import: r.canImport,
    };
  }
  return map;
}

/* ── Guards (defense in depth: proxy → page → API) ─────────────────────── */

export async function pageGuard(menuKey?: string): Promise<{ user: SessionUser; perms: PermMap }> {
  const user = await getSession();
  if (!user) redirect("/login");
  const perms = await getPerms(user.roleId);
  if (menuKey && !hasPerm(perms, menuKey, "view")) redirect(firstAllowedHref(perms));
  return { user, perms };
}

export async function apiAuth(
  menuKey: string,
  flag: Flag,
): Promise<{ user: SessionUser; perms: PermMap } | NextResponse> {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }
  const perms = await getPerms(user.roleId);
  if (!hasPerm(perms, menuKey, flag)) {
    return NextResponse.json(
      { ok: false, error: `Permission denied: ${menuKey}.${flag}` },
      { status: 403 },
    );
  }
  return { user, perms };
}

export function sessionCookieOptions(hours: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: hours * 3600,
  };
}
