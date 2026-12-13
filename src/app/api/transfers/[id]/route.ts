import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { voters, voteTransfers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("transfers", "edit");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const body = (await req.json().catch(() => null)) as { action?: string; note?: string } | null;
  const action = body?.action;
  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ ok: false, error: "Action must be approve or reject." }, { status: 422 });
  }
  const [t] = await db.select().from(voteTransfers).where(eq(voteTransfers.id, id));
  if (!t) return NextResponse.json({ ok: false, error: "Transfer not found." }, { status: 404 });
  if (t.status !== "Pending") return NextResponse.json({ ok: false, error: "Only pending requests can be decided." }, { status: 422 });
  const [voter] = await db.select().from(voters).where(eq(voters.id, t.voterId));
  if (!voter) return NextResponse.json({ ok: false, error: "Voter no longer exists." }, { status: 404 });

  const status = action === "approve" ? "Approved" : "Rejected";
  const note = (body?.note ?? "").trim().slice(0, 500);
  await db
    .update(voteTransfers)
    .set({ status, decidedBy: auth.user.userId, decidedAt: new Date(), decisionNote: note })
    .where(eq(voteTransfers.id, id));

  if (action === "approve") {
    await db
      .update(voters)
      .set({ constituencyId: t.toConstituencyId, updatedAt: new Date(), updatedBy: auth.user.userId })
      .where(eq(voters.id, t.voterId));
  }
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: action === "approve" ? "TRANSFER_APPROVE" : "TRANSFER_REJECT",
    entity: "transfer",
    entityId: id,
    details: {
      referenceNo: t.referenceNo,
      voterNo: voter.voterNo,
      from: t.fromConstituencyId,
      to: t.toConstituencyId,
      note,
      voteMoved: action === "approve",
    },
  });
  return NextResponse.json({ ok: true, status });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await apiAuth("transfers", "delete");
  if (auth instanceof NextResponse) return auth;
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  const [t] = await db.select().from(voteTransfers).where(eq(voteTransfers.id, id));
  if (!t) return NextResponse.json({ ok: false, error: "Transfer not found." }, { status: 404 });
  if (t.status === "Approved") {
    return NextResponse.json({ ok: false, error: "Approved transfers are part of the electoral history and cannot be deleted." }, { status: 422 });
  }
  await db.delete(voteTransfers).where(eq(voteTransfers.id, id));
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "TRANSFER_DELETE",
    entity: "transfer",
    entityId: id,
    details: { referenceNo: t.referenceNo, status: t.status },
  });
  return NextResponse.json({ ok: true });
}
