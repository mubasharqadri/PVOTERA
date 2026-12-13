import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { voters, constituencies, voteTransfers, users } from "@/db/schema";
import { and, eq, desc, ilike, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { apiAuth } from "@/lib/auth";
import { isIsoDate, todayIso } from "@/lib/cnic";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await apiAuth("transfers", "view");
  if (auth instanceof NextResponse) return auth;
  const sp = req.nextUrl.searchParams;
  const conds: SQL[] = [];
  const status = sp.get("status");
  if (status && ["Pending", "Approved", "Rejected"].includes(status)) conds.push(eq(voteTransfers.status, status));
  const search = sp.get("search");
  if (search) conds.push(or(ilike(voters.fullName, `%${search}%`), ilike(voters.cnic, `%${search}%`), ilike(voteTransfers.referenceNo, `%${search}%`)) as SQL);
  const fromC = alias(constituencies, "fc");
  const toC = alias(constituencies, "tc");
  const decider = alias(users, "dc");
  const rows = await db
    .select({ t: voteTransfers, voterNo: voters.voterNo, voterName: voters.fullName, cnic: voters.cnic, fromCode: fromC.code, toCode: toC.code, decidedByName: decider.fullName })
    .from(voteTransfers)
    .innerJoin(voters, eq(voteTransfers.voterId, voters.id))
    .leftJoin(fromC, eq(voteTransfers.fromConstituencyId, fromC.id))
    .innerJoin(toC, eq(voteTransfers.toConstituencyId, toC.id))
    .leftJoin(decider, eq(voteTransfers.decidedBy, decider.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(voteTransfers.id))
    .limit(500);
  return NextResponse.json({
    ok: true,
    rows: rows.map((r) => ({
      ...r.t,
      voterNo: r.voterNo,
      voterName: r.voterName,
      cnic: r.cnic,
      fromCode: r.fromCode ?? "—",
      toCode: r.toCode,
      decidedByName: r.decidedByName ?? "",
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await apiAuth("transfers", "add");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as { voterId?: number; toConstituencyId?: number; transferDate?: string; reason?: string } | null;
  const voterId = Number(body?.voterId);
  const toId = Number(body?.toConstituencyId);
  const transferDate = body?.transferDate || todayIso();
  if (!Number.isInteger(voterId) || voterId <= 0) return NextResponse.json({ ok: false, error: "Select a voter." }, { status: 422 });
  if (!Number.isInteger(toId) || toId <= 0) return NextResponse.json({ ok: false, error: "Select the destination constituency." }, { status: 422 });
  if (!isIsoDate(transferDate)) return NextResponse.json({ ok: false, error: "Invalid transfer date." }, { status: 422 });
  const [voter] = await db.select().from(voters).where(eq(voters.id, voterId));
  if (!voter) return NextResponse.json({ ok: false, error: "Voter not found." }, { status: 404 });
  if (voter.status === "Deceased") return NextResponse.json({ ok: false, error: "Deceased voters cannot be transferred." }, { status: 422 });
  if (voter.constituencyId === toId) return NextResponse.json({ ok: false, error: "Destination must differ from the current constituency." }, { status: 422 });
  const [to] = await db.select().from(constituencies).where(eq(constituencies.id, toId));
  if (!to) return NextResponse.json({ ok: false, error: "Unknown destination constituency." }, { status: 422 });
  const [pending] = await db.select({ id: voteTransfers.id }).from(voteTransfers).where(and(eq(voteTransfers.voterId, voterId), eq(voteTransfers.status, "Pending")));
  if (pending) return NextResponse.json({ ok: false, error: "This voter already has a pending transfer request." }, { status: 422 });

  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${voteTransfers.id}), 0) + 1` }).from(voteTransfers);
  const referenceNo = `TR-${String(next).padStart(6, "0")}`;
  const [row] = await db
    .insert(voteTransfers)
    .values({
      referenceNo,
      voterId,
      fromConstituencyId: voter.constituencyId,
      toConstituencyId: toId,
      transferDate,
      reason: (body?.reason ?? "").trim().slice(0, 500),
      createdBy: auth.user.userId,
    })
    .returning({ id: voteTransfers.id });
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "TRANSFER_CREATE",
    entity: "transfer",
    entityId: row.id,
    details: { referenceNo, voterNo: voter.voterNo, from: voter.constituencyId, to: toId, transferDate },
  });
  return NextResponse.json({ ok: true, id: row.id, referenceNo });
}
