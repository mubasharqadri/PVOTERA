import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/secret";
import { logAudit } from "@/lib/audit";

export async function POST() {
  const session = await getSession();
  if (session) {
    await logAudit({ userId: session.userId, username: session.username, action: "LOGOUT", entity: "auth" });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
