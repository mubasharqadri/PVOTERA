import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE, getSecret } from "@/lib/secret";

/**
 * Next.js 16 proxy (the current convention that replaces deprecated middleware).
 * Every request is authenticated here before any page or API is reachable —
 * without a valid session only /login and the login API are accessible.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === "/login";
  const isLoginApi = pathname === "/api/auth/login";

  let authenticated = false;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await jwtVerify(token, getSecret());
      authenticated = true;
    } catch {
      authenticated = false;
    }
  }

  if (authenticated && isLoginPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (!authenticated && !isLoginPage && !isLoginApi) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: "Authentication required" },
        { status: 401 },
      );
    }
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg|api/health).*)"],
};
