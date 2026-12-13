import { db } from "@/db";
import {
  voters,
  constituencies,
  familyMembers,
  voteTransfers,
  auditLogs,
  users,
} from "@/db/schema";
import { and, eq, desc, ilike, or, sql, inArray, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cleanCnic, isValidCnic, isIsoDate, todayIso, ageFromDob } from "@/lib/cnic";
import { logAudit, diffRecords } from "@/lib/audit";
import type {
  SessionUser,
  VoterListItem,
  VoterDetail,
  VoterInsert,
  FamilyInput,
  FamilyRow,
  TransferRow,
} from "@/lib/types";

import { GENDERS, EDUCATIONS, OCCUPATIONS, DISABILITY_TYPES, RELATIONS } from "@/lib/constants";

const IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,/;
const MAX_IMAGE_LEN = 600_000;

/* ── Listing ───────────────────────────────────────────────────────────── */

export interface VoterFilters {
  search?: string;
  constituencyId?: number;
  status?: string;
  gender?: string;
  abroad?: boolean;
  disability?: boolean;
  nadra?: string;
}

export function voterConditions(f: VoterFilters): SQL[] {
  const conds: SQL[] = [];
  if (f.search) {
    const term = `%${f.search.trim()}%`;
    const digits = cleanCnic(f.search);
    const ors = [
      ilike(voters.fullName, term),
      ilike(voters.fatherName, term),
      ilike(voters.voterNo, term),
      ilike(voters.mobile, term),
    ];
    if (digits.length > 0) ors.push(ilike(voters.cnic, `%${digits}%`));
    conds.push(or(...ors) as SQL);
  }
  if (f.constituencyId) conds.push(eq(voters.constituencyId, f.constituencyId));
  if (f.status) conds.push(eq(voters.status, f.status));
  if (f.gender) conds.push(eq(voters.gender, f.gender));
  if (f.abroad !== undefined) conds.push(eq(voters.abroad, f.abroad));
  if (f.disability !== undefined) conds.push(eq(voters.disability, f.disability));
  if (f.nadra) conds.push(eq(voters.nadraStatus, f.nadra));
  return conds;
}

export function parseVoterFilters(sp: URLSearchParams): VoterFilters {
  const f: VoterFilters = {};
  const search = sp.get("search");
  if (search) f.search = search;
  const ci = Number(sp.get("constituencyId"));
  if (Number.isInteger(ci) && ci > 0) f.constituencyId = ci;
  const status = sp.get("status");
  if (status === "Active" || status === "Deceased") f.status = status;
  const gender = sp.get("gender");
  if (gender && GENDERS.includes(gender)) f.gender = gender;
  const abroad = sp.get("abroad");
  if (abroad === "1") f.abroad = true;
  if (abroad === "0") f.abroad = false;
  const disability = sp.get("disability");
  if (disability === "1") f.disability = true;
  const nadra = sp.get("nadra");
  if (nadra) f.nadra = nadra;
  return f;
}

const voterSelect = {
  voter: voters,
  constituencyCode: constituencies.code,
  constituencyName: constituencies.name,
};

export async function listVoters(
  f: VoterFilters,
  page = 1,
  pageSize = 20,
): Promise<{ rows: VoterListItem[]; total: number; page: number; pageSize: number }> {
  const conds = voterConditions(f);
  const where = conds.length ? and(...conds) : undefined;
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(voters).where(where);
  const rows = await db
    .select(voterSelect)
    .from(voters)
    .leftJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .where(where)
    .orderBy(desc(voters.id))
    .limit(Math.min(pageSize, 100))
    .offset((Math.max(page, 1) - 1) * pageSize);
  return {
    rows: rows.map((r) => ({ ...r.voter, constituencyCode: r.constituencyCode ?? "—", constituencyName: r.constituencyName ?? "" })),
    total: count,
    page,
    pageSize,
  };
}

/* ── Detail ────────────────────────────────────────────────────────────── */

export async function getTransfersForVoter(voterId: number): Promise<TransferRow[]> {
  const fromC = alias(constituencies, "from_c");
  const toC = alias(constituencies, "to_c");
  const decider = alias(users, "decider");
  const rows = await db
    .select({
      t: voteTransfers,
      voterNo: voters.voterNo,
      voterName: voters.fullName,
      cnic: voters.cnic,
      fromCode: fromC.code,
      toCode: toC.code,
      decidedByName: decider.fullName,
    })
    .from(voteTransfers)
    .innerJoin(voters, eq(voteTransfers.voterId, voters.id))
    .leftJoin(fromC, eq(voteTransfers.fromConstituencyId, fromC.id))
    .innerJoin(toC, eq(voteTransfers.toConstituencyId, toC.id))
    .leftJoin(decider, eq(voteTransfers.decidedBy, decider.id))
    .where(eq(voteTransfers.voterId, voterId))
    .orderBy(desc(voteTransfers.id));
  return rows.map((r) => ({
    id: r.t.id,
    referenceNo: r.t.referenceNo,
    voterId: r.t.voterId,
    voterNo: r.voterNo,
    voterName: r.voterName,
    cnic: r.cnic,
    fromConstituencyId: r.t.fromConstituencyId,
    fromCode: r.fromCode ?? "—",
    toConstituencyId: r.t.toConstituencyId,
    toCode: r.toCode,
    transferDate: r.t.transferDate,
    reason: r.t.reason,
    status: r.t.status,
    decidedByName: r.decidedByName ?? "",
    decidedAt: r.t.decidedAt,
    decisionNote: r.t.decisionNote,
    createdAt: r.t.createdAt,
  }));
}

export async function getVoterDetail(id: number): Promise<VoterDetail | null> {
  const rows = await db
    .select(voterSelect)
    .from(voters)
    .leftJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .where(eq(voters.id, id));
  if (!rows[0]) return null;
  const voter: VoterListItem = {
    ...rows[0].voter,
    constituencyCode: rows[0].constituencyCode ?? "—",
    constituencyName: rows[0].constituencyName ?? "",
  };
  const fam = await db.select().from(familyMembers).where(eq(familyMembers.voterId, id)).orderBy(familyMembers.id);
  const linkedIds = fam.map((f) => f.linkedVoterId).filter((x): x is number => Boolean(x));
  const linked = linkedIds.length
    ? await db.select({ id: voters.id, voterNo: voters.voterNo }).from(voters).where(inArray(voters.id, linkedIds))
    : [];
  const linkedMap = new Map(linked.map((l) => [l.id, l.voterNo]));
  const family: FamilyRow[] = fam.map((f) => ({ ...f, linkedVoterNo: f.linkedVoterId ? (linkedMap.get(f.linkedVoterId) ?? "") : "" }));
  const transfers = await getTransfersForVoter(id);
  const audit = await db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.entity, "voter"), eq(auditLogs.entityId, String(id))))
    .orderBy(desc(auditLogs.id))
    .limit(20);
  return { voter, family, transfers, audit };
}

/* ── Validation ────────────────────────────────────────────────────────── */

export interface CleanVoter {
  data: Omit<VoterInsert, "voterNo">;
  family: FamilyInput[];
}

function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function validateVoterBody(
  body: Record<string, unknown>,
  excludeId?: number,
): Promise<{ errors: Record<string, string>; clean?: CleanVoter }> {
  const errors: Record<string, string> = {};
  const fullName = str(body.fullName, 120);
  if (!fullName) errors.fullName = "Full name is required.";
  const gender = str(body.gender, 10);
  if (!GENDERS.includes(gender)) errors.gender = "Select a valid gender.";
  const cnic = cleanCnic(str(body.cnic, 20));
  if (!isValidCnic(cnic)) errors.cnic = "CNIC must be 13 digits with a valid province code (1–7).";
  const dob = str(body.dob, 10);
  if (!dob || !isIsoDate(dob)) errors.dob = "Date of birth is required (YYYY-MM-DD).";
  else if ((ageFromDob(dob) ?? 0) < 18) errors.dob = "Voter must be at least 18 years old.";

  const cnicIssueDate = str(body.cnicIssueDate, 10);
  if (cnicIssueDate && !isIsoDate(cnicIssueDate)) errors.cnicIssueDate = "Invalid issue date.";
  const cnicExpiryDate = str(body.cnicExpiryDate, 10);
  if (cnicExpiryDate && !isIsoDate(cnicExpiryDate)) errors.cnicExpiryDate = "Invalid expiry date.";
  if (cnicIssueDate && cnicExpiryDate && isIsoDate(cnicIssueDate) && isIsoDate(cnicExpiryDate) && cnicExpiryDate <= cnicIssueDate)
    errors.cnicExpiryDate = "Expiry must be after the issue date.";

  const ntn = str(body.ntn, 20);
  if (ntn && !/^\d{7}-?\d?$/.test(ntn)) errors.ntn = "NTN format: 1234567-8.";

  let mobile = str(body.mobile, 20).replace(/[\s-]/g, "");
  if (mobile.startsWith("+92")) mobile = `0${mobile.slice(3)}`;
  else if (mobile.startsWith("92") && mobile.length === 12) mobile = `0${mobile.slice(2)}`;
  if (mobile && !/^03\d{9}$/.test(mobile)) errors.mobile = "Mobile format: 03001234567.";

  const constituencyId = Number(body.constituencyId);
  if (!Number.isInteger(constituencyId) || constituencyId <= 0) {
    errors.constituencyId = "Constituency is required.";
  } else {
    const c = await db.select({ id: constituencies.id }).from(constituencies).where(eq(constituencies.id, constituencyId));
    if (!c[0]) errors.constituencyId = "Unknown constituency.";
  }

  const memberSince = str(body.memberSince, 10) || todayIso();
  if (!isIsoDate(memberSince)) errors.memberSince = "Invalid member-since date.";

  const status = str(body.status, 10) || "Active";
  if (!["Active", "Deceased"].includes(status)) errors.status = "Invalid status.";
  const deceasedDate = str(body.deceasedDate, 10);
  if (status === "Deceased" && (!deceasedDate || !isIsoDate(deceasedDate)))
    errors.deceasedDate = "Date of death is required for deceased voters.";

  const disability = body.disability === true;
  const disabilityType = str(body.disabilityType, 30);
  if (disability && !DISABILITY_TYPES.includes(disabilityType))
    errors.disabilityType = "Select the disability type.";

  const abroad = body.abroad === true;
  const country = str(body.country, 60);
  const city = str(body.city, 60);
  if (abroad && (!country || !city)) errors.country = "Country and city are required when abroad.";

  const education = str(body.education, 40);
  if (education && !EDUCATIONS.includes(education)) errors.education = "Invalid education value.";
  const occupation = str(body.occupation, 40);
  if (occupation && !OCCUPATIONS.includes(occupation)) errors.occupation = "Invalid occupation value.";

  const images: Record<string, string> = {};
  for (const key of ["photo", "faceImage", "thumbImage"] as const) {
    const v = typeof body[key] === "string" ? (body[key] as string) : "";
    if (v && (!IMAGE_RE.test(v) || v.length > MAX_IMAGE_LEN)) {
      errors[key] = "Image must be JPEG/PNG/WebP under 450 KB.";
    }
    images[key] = v;
  }

  const familyRaw = Array.isArray(body.family) ? body.family.slice(0, 30) : [];
  const family: FamilyInput[] = [];
  for (const item of familyRaw) {
    const f = item as Record<string, unknown>;
    const name = str(f.name, 120);
    if (!name) continue;
    const fcnic = cleanCnic(str(f.cnic, 20));
    if (fcnic && !isValidCnic(fcnic)) {
      errors.family = `Family member "${name}": CNIC must be 13 valid digits.`;
      continue;
    }
    const relation = str(f.relation, 30) || "Other";
    family.push({
      name,
      cnic: fcnic,
      relation: RELATIONS.includes(relation) ? relation : "Other",
      gender: GENDERS.includes(str(f.gender, 10)) ? str(f.gender, 10) : "",
      isVoter: f.isVoter === true,
    });
  }

  if (cnic && !errors.cnic) {
    const dup = await db.select({ id: voters.id }).from(voters).where(eq(voters.cnic, cnic));
    if (dup[0] && dup[0].id !== excludeId) errors.cnic = "This CNIC is already registered to another voter.";
  }

  if (Object.keys(errors).length) return { errors };

  return {
    errors,
    clean: {
      data: {
        fullName,
        fatherName: str(body.fatherName, 120),
        gender,
        cnic,
        cnicIssueDate: cnicIssueDate || null,
        cnicExpiryDate: cnicExpiryDate || null,
        ntn,
        dob,
        mobile,
        streetNo: str(body.streetNo, 30),
        houseNo: str(body.houseNo, 30),
        permanentAddress: str(body.permanentAddress, 500),
        currentAddress: str(body.currentAddress, 500),
        constituencyId,
        memberSince,
        status,
        deceasedDate: status === "Deceased" ? deceasedDate : null,
        disability,
        disabilityType: disability ? disabilityType : "",
        disabilityDetails: disability ? str(body.disabilityDetails, 500) : "",
        abroad,
        country: abroad ? country : "",
        city: abroad ? city : "",
        education,
        occupation,
        businessName: str(body.businessName, 120),
        photo: images.photo,
        faceImage: images.faceImage,
        thumbImage: images.thumbImage,
        notes: str(body.notes, 2000),
      },
      family,
    },
  };
}

/* ── Mutations (audited) ───────────────────────────────────────────────── */

async function insertFamily(voterId: number, family: FamilyInput[]) {
  if (!family.length) return;
  const cnics = family.map((f) => f.cnic).filter(Boolean);
  const matches = cnics.length
    ? await db.select({ id: voters.id, cnic: voters.cnic }).from(voters).where(inArray(voters.cnic, cnics))
    : [];
  const byCnic = new Map(matches.map((m) => [m.cnic, m.id]));
  for (const f of family) {
    const linked = f.cnic ? byCnic.get(f.cnic) : undefined;
    await db.insert(familyMembers).values({
      voterId,
      name: f.name,
      cnic: f.cnic,
      relation: f.relation,
      gender: f.gender,
      isVoter: f.isVoter || Boolean(linked),
      linkedVoterId: linked && linked !== voterId ? linked : null,
    });
  }
}

export async function createVoter(clean: CleanVoter, user: SessionUser): Promise<number> {
  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${voters.id}), 0) + 1` }).from(voters);
  const voterNo = `PV-${String(next).padStart(6, "0")}`;
  const now = new Date();
  const [row] = await db
    .insert(voters)
    .values({
      ...clean.data,
      voterNo,
      faceEnrolledAt: clean.data.faceImage ? now : null,
      thumbEnrolledAt: clean.data.thumbImage ? now : null,
      createdBy: user.userId,
      updatedBy: user.userId,
    })
    .returning({ id: voters.id });
  await insertFamily(row.id, clean.family);
  await logAudit({
    userId: user.userId,
    username: user.username,
    action: "CREATE",
    entity: "voter",
    entityId: row.id,
    details: { voterNo, fullName: clean.data.fullName, cnic: clean.data.cnic, familyMembers: clean.family.length },
  });
  return row.id;
}

export async function updateVoter(id: number, clean: CleanVoter, user: SessionUser): Promise<void> {
  const before = await db.select().from(voters).where(eq(voters.id, id));
  if (!before[0]) throw new Error("Voter not found");
  const now = new Date();
  const data: Omit<VoterInsert, "voterNo"> = {
    ...clean.data,
    updatedAt: now,
    updatedBy: user.userId,
    faceEnrolledAt: clean.data.faceImage ? (before[0].faceEnrolledAt ?? now) : null,
    thumbEnrolledAt: clean.data.thumbImage ? (before[0].thumbEnrolledAt ?? now) : null,
  };
  await db.update(voters).set(data).where(eq(voters.id, id));
  await db.delete(familyMembers).where(eq(familyMembers.voterId, id));
  await insertFamily(id, clean.family);
  const changes = diffRecords(before[0] as unknown as Record<string, unknown>, data as Record<string, unknown>);
  delete changes.updatedAt;
  delete changes.updatedBy;
  await logAudit({
    userId: user.userId,
    username: user.username,
    action: "UPDATE",
    entity: "voter",
    entityId: id,
    details: { voterNo: before[0].voterNo, changes, familyMembers: clean.family.length },
  });
}

export async function deleteVoter(id: number, user: SessionUser): Promise<boolean> {
  const before = await db.select().from(voters).where(eq(voters.id, id));
  if (!before[0]) return false;
  const snapshot: Record<string, unknown> = { ...before[0] };
  for (const k of ["photo", "faceImage", "thumbImage"]) snapshot[k] = snapshot[k] ? "[image archived in backup]" : "";
  const fam = await db.select().from(familyMembers).where(eq(familyMembers.voterId, id));
  await db.delete(voters).where(eq(voters.id, id));
  await logAudit({
    userId: user.userId,
    username: user.username,
    action: "DELETE",
    entity: "voter",
    entityId: id,
    details: { snapshot, family: fam.map(({ name, cnic, relation }) => ({ name, cnic, relation })) },
  });
  return true;
}

/* ── Dashboard aggregates ──────────────────────────────────────────────── */

export async function dashboardData(cnicWarnDays: number) {
  const countWhere = async (cond?: SQL) => {
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(voters).where(cond);
    return count;
  };
  const today = todayIso();
  const warnEnd = new Date(Date.now() + cnicWarnDays * 86400000).toISOString().slice(0, 10);
  const [total, deceased, abroad, disability, face, thumb, unverified, expired, expiring, pending] = await Promise.all([
    countWhere(),
    countWhere(eq(voters.status, "Deceased")),
    countWhere(eq(voters.abroad, true)),
    countWhere(eq(voters.disability, true)),
    countWhere(sql`${voters.faceImage} <> ''`),
    countWhere(sql`${voters.thumbImage} <> ''`),
    countWhere(eq(voters.nadraStatus, "Unverified")),
    countWhere(sql`${voters.cnicExpiryDate} is not null and ${voters.cnicExpiryDate} < ${today}`),
    countWhere(sql`${voters.cnicExpiryDate} is not null and ${voters.cnicExpiryDate} >= ${today} and ${voters.cnicExpiryDate} <= ${warnEnd}`),
    db.select({ count: sql<number>`count(*)::int` }).from(voteTransfers).where(eq(voteTransfers.status, "Pending")).then((r) => r[0].count),
  ]);
  const byConstituency = await db
    .select({ code: constituencies.code, name: constituencies.name, count: sql<number>`count(${voters.id})::int` })
    .from(constituencies)
    .leftJoin(voters, eq(voters.constituencyId, constituencies.id))
    .groupBy(constituencies.id)
    .orderBy(desc(sql`count(${voters.id})`))
    .limit(8);
  const genderRows = await db
    .select({ gender: voters.gender, count: sql<number>`count(*)::int` })
    .from(voters)
    .groupBy(voters.gender);
  const recent = await db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(8);
  return {
    total, deceased, abroad, disability, face, thumb, unverified, expired, expiring, pending,
    active: total - deceased,
    byConstituency, genderRows, recent,
  };
}
