import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { voters } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { getVoterDetail, validateVoterBody, updateVoter, deleteVoter } from "@/lib/voters";
import { isIsoDate } from "@/lib/cnic";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

async function getId(ctx: Ctx): Promise<number | null> {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("voters", "view");
  if (auth instanceof NextResponse) return auth;
  const id = await getId(ctx);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const detail = await getVoterDetail(id);
  if (!detail) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  return NextResponse.json({ ok: true, ...detail });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("voters", "edit");
  if (auth instanceof NextResponse) return auth;
  const id = await getId(ctx);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  const { errors, clean } = await validateVoterBody(body, id);
  if (!clean) return NextResponse.json({ ok: false, errors }, { status: 422 });
  await updateVoter(id, clean, auth.user);
  return NextResponse.json({ ok: true, id });
}

/** Partial update: lifecycle status (Active / Deceased). */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("voters", "edit");
  if (auth instanceof NextResponse) return auth;
  const id = await getId(ctx);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const body = (await req.json().catch(() => null)) as { status?: string; deceasedDate?: string } | null;
  const status = body?.status ?? "";
  if (!["Active", "Deceased"].includes(status)) {
    return NextResponse.json({ ok: false, error: "Status must be Active or Deceased." }, { status: 422 });
  }
  const deceasedDate = body?.deceasedDate ?? "";
  if (status === "Deceased" && !isIsoDate(deceasedDate)) {
    return NextResponse.json({ ok: false, error: "A valid date of death is required." }, { status: 422 });
  }
  const [before] = await db.select().from(voters).where(eq(voters.id, id));
  if (!before) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  await db
    .update(voters)
    .set({
      status,
      deceasedDate: status === "Deceased" ? deceasedDate : null,
      updatedAt: new Date(),
      updatedBy: auth.user.userId,
    })
    .where(eq(voters.id, id));
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "STATUS_CHANGE",
    entity: "voter",
    entityId: id,
    details: { voterNo: before.voterNo, before: before.status, after: status, deceasedDate: status === "Deceased" ? deceasedDate : null },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("voters", "delete");
  if (auth instanceof NextResponse) return auth;
  const id = await getId(ctx);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const deleted = await deleteVoter(id, auth.user);
  if (!deleted) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
