import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { voters } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { verifyCnic } from "@/lib/nadra";
import { logAudit } from "@/lib/audit";

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth("verification", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const [voter] = await db.select().from(voters).where(eq(voters.id, id));
  if (!voter) return NextResponse.json({ ok: false, error: "Voter not found" }, { status: 404 });
  try {
    const result = await verifyCnic(voter);
    await db
      .update(voters)
      .set({ nadraStatus: result.status, nadraRef: result.reference, nadraVerifiedAt: new Date(result.verifiedAt) })
      .where(eq(voters.id, id));
    await logAudit({
      userId: auth.user.userId,
      username: auth.user.username,
      action: "VERIFY",
      entity: "voter",
      entityId: id,
      details: { voterNo: voter.voterNo, cnic: voter.cnic, status: result.status, mode: result.mode, reference: result.reference, checks: result.checks },
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed";
    await logAudit({
      userId: auth.user.userId,
      username: auth.user.username,
      action: "VERIFY_FAILED",
      entity: "voter",
      entityId: id,
      details: { message },
    });
    return NextResponse.json({ ok: false, error: `NADRA verification failed: ${message}` }, { status: 502 });
  }
}
