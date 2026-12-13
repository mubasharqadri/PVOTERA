import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { apiAuth } from "@/lib/auth";
import { listVoters, parseVoterFilters, validateVoterBody, createVoter } from "@/lib/voters";

export async function GET(req: NextRequest) {
  const auth = await apiAuth("voters", "view");
  if (auth instanceof NextResponse) return auth;
  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(sp.get("pageSize")) || 20));
  const result = await listVoters(parseVoterFilters(sp), page, pageSize);
  return NextResponse.json({ ok: true, ...result });
}

export async function POST(req: NextRequest) {
  const auth = await apiAuth("voters", "add");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  const { errors, clean } = await validateVoterBody(body);
  if (!clean) return NextResponse.json({ ok: false, errors }, { status: 422 });
  const id = await createVoter(clean, auth.user);
  return NextResponse.json({ ok: true, id });
}
