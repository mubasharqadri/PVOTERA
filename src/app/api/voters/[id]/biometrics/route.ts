import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { voters } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,/;
const MAX_LEN = 600_000;

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth("biometrics", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const body = (await req.json().catch(() => null)) as { faceImage?: string; thumbImage?: string } | null;
  if (!body || (body.faceImage === undefined && body.thumbImage === undefined)) {
    return NextResponse.json({ ok: false, error: "Provide faceImage and/or thumbImage." }, { status: 400 });
  }
  for (const key of ["faceImage", "thumbImage"] as const) {
    const v = body[key];
    if (v !== undefined && v !== "" && (!IMAGE_RE.test(v) || v.length > MAX_LEN)) {
      return NextResponse.json({ ok: false, error: `${key}: JPEG/PNG/WebP under 450 KB required.` }, { status: 422 });
    }
  }
  const [before] = await db.select().from(voters).where(eq(voters.id, id));
  if (!before) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  const now = new Date();
  const set: Record<string, unknown> = { updatedAt: now, updatedBy: auth.user.userId };
  if (body.faceImage !== undefined) {
    set.faceImage = body.faceImage;
    set.faceEnrolledAt = body.faceImage ? now : null;
  }
  if (body.thumbImage !== undefined) {
    set.thumbImage = body.thumbImage;
    set.thumbEnrolledAt = body.thumbImage ? now : null;
  }
  await db.update(voters).set(set).where(eq(voters.id, id));
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "BIOMETRIC_ENROLL",
    entity: "voter",
    entityId: id,
    details: { voterNo: before.voterNo, face: body.faceImage !== undefined ? Boolean(body.faceImage) : "unchanged", thumb: body.thumbImage !== undefined ? Boolean(body.thumbImage) : "unchanged" },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth("biometrics", "delete");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [before] = await db.select().from(voters).where(eq(voters.id, id));
  if (!before) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  await db
    .update(voters)
    .set({ faceImage: "", thumbImage: "", faceEnrolledAt: null, thumbEnrolledAt: null, updatedAt: new Date(), updatedBy: auth.user.userId })
    .where(eq(voters.id, id));
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "BIOMETRIC_CLEAR",
    entity: "voter",
    entityId: id,
    details: { voterNo: before.voterNo },
  });
  return NextResponse.json({ ok: true });
}
