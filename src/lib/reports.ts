import { db } from "@/db";
import { voters, constituencies, familyMembers, voteTransfers, auditLogs, users } from "@/db/schema";
import { and, eq, desc, ilike, or, sql, gte, lte, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getSettings } from "@/lib/settings";
import { getVoterDetail } from "@/lib/voters";
import { formatCnic, fmtDate, fmtDateTime, ageFromDob, cnicExpiryState, pakistanNow } from "@/lib/cnic";
import { t, tOpt, tValue, type Lang } from "@/lib/i18n";
import type { ReportColumn, ReportMeta, ReportPayload, SessionUser, Orientation, ReportLabels } from "@/lib/types";

const ROW_CAP = 5000;

export interface ReportDef extends ReportMeta {
  columns: ReportColumn[];
}

/** Column from a bilingual dictionary key. */
const C = (key: string, dictKey: string, w: number, align?: "left" | "center" | "right"): ReportColumn => ({
  key,
  label: t("en", dictKey),
  labelUr: t("ur", dictKey),
  w,
  align,
});

const def = (
  type: string,
  dictBase: string,
  menuKey: string,
  orientation: Orientation,
  filters: string[],
  columns: ReportColumn[],
): ReportDef => ({
  type,
  menuKey,
  title: t("en", `${dictBase}.title`),
  titleUr: t("ur", `${dictBase}.title`),
  desc: t("en", `${dictBase}.desc`),
  descUr: t("ur", `${dictBase}.desc`),
  orientation,
  filters,
  columns,
});

export const REPORT_DEFS: Record<string, ReportDef> = {
  roll: def("roll", "r.roll", "rpt-roll", "landscape", ["constituency", "status", "gender", "search"], [
    C("voterNo", "c.voterNo", 9), C("name", "v.fullName", 16), C("father", "v.fatherShort", 14), C("cnic", "v.cnic", 13),
    C("gender", "c.gender", 7), C("age", "c.age", 5, "center"), C("mobile", "c.mobile", 11), C("const", "c.constituency", 10),
    C("address", "v.houseStreet", 14), C("status", "c.status", 8),
  ]),
  family: def("family", "r.family", "rpt-family", "landscape", ["constituency", "search"], [
    C("voterNo", "c.voterNo", 9), C("voter", "v.voter", 15), C("cnic", "v.voterCnic", 13), C("member", "v.familyMember", 15),
    C("mcnic", "v.memberCnic", 13), C("relation", "v.relation", 8), C("gender", "c.gender", 7),
    C("isVoter", "r.isVoter", 7, "center"), C("linked", "v.linkedVoterNo", 9), C("const", "c.constituency", 9),
  ]),
  transfers: def("transfers", "r.transfers", "rpt-transfers", "landscape", ["status", "dates", "search"], [
    C("ref", "c.reference", 10), C("date", "c.date", 10), C("voterNo", "c.voterNo", 9), C("name", "v.voter", 15),
    C("cnic", "v.cnic", 13), C("from", "c.from", 8), C("to", "c.to", 8), C("status", "c.status", 8),
    C("by", "c.decidedBy", 12), C("reason", "c.reason", 18),
  ]),
  deceased: def("deceased", "r.deceased", "rpt-deceased", "portrait", ["constituency", "dates"], [
    C("voterNo", "c.voterNo", 10), C("name", "v.fullName", 18), C("cnic", "v.cnic", 15), C("gender", "c.gender", 8),
    C("const", "c.constituency", 11), C("dod", "v.dateOfDeath", 12), C("age", "v.ageAtDeath", 9, "center"), C("member", "v.memberSinceShort", 12),
  ]),
  abroad: def("abroad", "r.abroad", "rpt-abroad", "portrait", ["constituency", "search"], [
    C("voterNo", "c.voterNo", 10), C("name", "v.fullName", 17), C("cnic", "v.cnic", 15), C("country", "v.country", 15),
    C("city", "v.city", 10), C("mobile", "c.mobile", 12), C("const", "c.constituency", 10), C("member", "v.memberSinceShort", 11),
  ]),
  disability: def("disability", "r.disability", "rpt-disability", "portrait", ["constituency", "gender"], [
    C("voterNo", "c.voterNo", 10), C("name", "v.fullName", 18), C("cnic", "v.cnic", 15), C("gender", "c.gender", 8),
    C("type", "v.disabilityType", 12), C("const", "c.constituency", 11), C("mobile", "c.mobile", 12), C("member", "v.memberSinceShort", 11),
  ]),
  cnic: def("cnic", "r.cnic", "rpt-cnic", "landscape", ["constituency", "nadra", "expiry", "search"], [
    C("voterNo", "c.voterNo", 9), C("name", "v.fullName", 17), C("cnic", "v.cnic", 14), C("issue", "v.issueDate", 10),
    C("expiry", "v.expiryDate", 10), C("state", "v.validity", 10), C("nadra", "v.nadraStatus", 12),
    C("verified", "v.verifiedAt", 13), C("const", "c.constituency", 9),
  ]),
  summary: def("summary", "r.summary", "rpt-summary", "landscape", [], [
    C("code", "r.code", 7), C("name", "c.constituency", 15), C("province", "r.province", 14), C("total", "c.total", 6, "right"),
    C("male", "c.male", 6, "right"), C("female", "c.female", 6, "right"), C("active", "c.active", 6, "right"),
    C("deceased", "c.deceased", 7, "right"), C("abroad", "v.abroad", 6, "right"), C("disability", "v.disability", 7, "right"),
    C("face", "r.faceEnr", 6, "right"), C("thumb", "r.thumbEnr", 7, "right"), C("pending", "v.pendingTr", 7, "right"),
  ]),
  audit: def("audit", "r.audit", "rpt-audit", "landscape", ["dates", "action", "search"], [
    C("time", "c.timePkt", 13), C("user", "c.operator", 11), C("action", "c.action", 12), C("entity", "c.entity", 8),
    C("entityId", "c.id", 6), C("ip", "c.ip", 10), C("details", "c.details", 40),
  ]),
  profile: {
    type: "profile", menuKey: "voters",
    title: t("en", "r.profile.title"), titleUr: t("ur", "r.profile.title"),
    desc: "Complete individual voter record.", descUr: "مکمل انفرادی ووٹر ریکارڈ۔",
    orientation: "portrait", filters: [], columns: [],
  },
};

export const REPORT_LIST: ReportMeta[] = Object.values(REPORT_DEFS)
  .filter((d) => d.type !== "profile")
  .map(({ type, menuKey, title, titleUr, desc, descUr, orientation, filters }) => ({ type, menuKey, title, titleUr, desc, descUr, orientation, filters }));

export type ReportFilters = Record<string, string>;

function num(v: string | undefined): number | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

function voterConds(f: ReportFilters): SQL[] {
  const conds: SQL[] = [];
  const ci = num(f.constituencyId);
  if (ci) conds.push(eq(voters.constituencyId, ci));
  if (f.status === "Active" || f.status === "Deceased") conds.push(eq(voters.status, f.status));
  if (f.gender) conds.push(eq(voters.gender, f.gender));
  if (f.nadra) conds.push(eq(voters.nadraStatus, f.nadra));
  if (f.search) {
    const term = `%${f.search.trim()}%`;
    conds.push(or(ilike(voters.fullName, term), ilike(voters.cnic, term), ilike(voters.voterNo, term), ilike(voters.country, term), ilike(voters.city, term)) as SQL);
  }
  return conds;
}

const baseSelect = { v: voters, code: constituencies.code };

async function baseVoters(f: ReportFilters, extra: SQL[] = []) {
  const conds = [...voterConds(f), ...extra];
  return db
    .select(baseSelect)
    .from(voters)
    .leftJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(voters.voterNo)
    .limit(ROW_CAP + 1);
}

const NADRA_KEYS: Record<string, string> = {
  Unverified: "v.unverified", "Format Verified": "v.formatVerified", Verified: "v.verified", Mismatch: "v.mismatch",
};
const VALIDITY_KEYS: Record<string, string> = {
  Valid: "v.valid", "Expiring Soon": "v.expiringSoon", Expired: "v.expired", Unknown: "v.unknown",
};

export async function buildReport(
  type: string,
  f: ReportFilters,
  user: SessionUser,
  orientation?: Orientation,
  lang: Lang = "en",
): Promise<ReportPayload | null> {
  const d = REPORT_DEFS[type];
  if (!d) return null;
  const settings = await getSettings();
  const printedBy = `${user.fullName} (${user.username})`;
  const printTime = pakistanNow();
  const subtitleParts: string[] = [];

  /* Localized value helpers */
  const gv = (v: string) => tValue(lang, "c", v); // gender / status
  const yn = (b: boolean) => t(lang, b ? "c.yes" : "c.no");
  const nadraV = (v: string) => tOpt(lang, NADRA_KEYS[v] ?? "", v);
  const validityV = (v: string) => tOpt(lang, VALIDITY_KEYS[v] ?? "", v);
  const relV = (v: string) => tValue(lang, "rel", v);

  const labels: ReportLabels = {
    printedBy: t(lang, "r.printedBy"),
    printTime: t(lang, "r.printTime"),
    page: t(lang, "c.page"),
    of: t(lang, "c.of"),
    totalRecords: t(lang, "r.totalRecords"),
    truncated: t(lang, "r.truncated"),
  };
  const columns = d.columns.map((c) => ({ ...c, label: lang === "ur" ? c.labelUr : c.label }));
  const title = lang === "ur" ? d.titleUr : d.title;

  let rows: string[][] = [];
  let profile: ReportPayload["profile"];

  if (type === "profile") {
    const id = num(f.id);
    if (!id) return null;
    const detail = await getVoterDetail(id);
    if (!detail) return null;
    const v = detail.voter;
    const age = ageFromDob(v.dob);
    const dash = "—";
    profile = {
      sections: [
        { title: t(lang, "vr.identity"), fields: [
          [t(lang, "c.voterNo"), v.voterNo], [t(lang, "v.fullName"), v.fullName], [t(lang, "v.fatherShort"), v.fatherName || dash],
          [t(lang, "c.gender"), gv(v.gender)], [t(lang, "v.cnic"), formatCnic(v.cnic)], [t(lang, "v.issueDate"), fmtDate(v.cnicIssueDate)],
          [t(lang, "v.expiryDate"), fmtDate(v.cnicExpiryDate)], [t(lang, "v.ntnShort"), v.ntn || dash], [t(lang, "v.dob"), fmtDate(v.dob)],
          [t(lang, "c.age"), age !== null ? `${age} ${t(lang, "vf.years")}` : dash], [t(lang, "v.nadraStatus"), nadraV(v.nadraStatus)], [t(lang, "v.nadraRef"), v.nadraRef || dash],
        ]},
        { title: t(lang, "vr.contactAddress"), fields: [
          [t(lang, "c.mobile"), v.mobile || dash], [t(lang, "v.street"), v.streetNo || dash], [t(lang, "v.house"), v.houseNo || dash],
          [t(lang, "v.permAddress"), v.permanentAddress || dash], [t(lang, "v.currAddress"), v.currentAddress || dash],
        ]},
        { title: t(lang, "vr.electoral"), fields: [
          [t(lang, "c.constituency"), `${v.constituencyCode} — ${v.constituencyName}`], [t(lang, "v.memberSince"), fmtDate(v.memberSince)],
          [t(lang, "c.status"), gv(v.status)], [t(lang, "v.dateOfDeath"), fmtDate(v.deceasedDate)], [t(lang, "m.transfers"), String(detail.transfers.length)],
        ]},
        { title: t(lang, "vr.personalOverseas"), fields: [
          [t(lang, "v.education"), tValue(lang, "edu", v.education) || dash], [t(lang, "v.occupation"), tValue(lang, "occ", v.occupation) || dash],
          [t(lang, "v.business"), v.businessName || dash],
          [t(lang, "v.disability"), v.disability ? `${t(lang, "c.yes")} — ${tValue(lang, "dis", v.disabilityType)}` : t(lang, "c.no")],
          [t(lang, "v.disabilityType"), v.disabilityDetails || dash],
          [t(lang, "v.abroad"), yn(v.abroad)], [t(lang, "v.country"), v.country || dash], [t(lang, "v.city"), v.city || dash],
        ]},
        { title: t(lang, "vr.biometricsRecord"), fields: [
          [t(lang, "v.faceEnr"), v.faceEnrolledAt ? fmtDateTime(v.faceEnrolledAt) : t(lang, "v.missing")],
          [t(lang, "v.thumbEnr"), v.thumbEnrolledAt ? fmtDateTime(v.thumbEnrolledAt) : t(lang, "v.missing")],
          [t(lang, "c.created"), fmtDateTime(v.createdAt)], [t(lang, "c.lastUpdated"), fmtDateTime(v.updatedAt)], [t(lang, "c.notes"), v.notes || dash],
        ]},
      ],
      familyHeader: [t(lang, "c.name"), t(lang, "v.cnic"), t(lang, "v.relation"), t(lang, "c.gender"), t(lang, "r.isVoter"), t(lang, "v.linkedVoterNo")],
      familyRows: detail.family.map((m) => [m.name, m.cnic ? formatCnic(m.cnic) : dash, relV(m.relation), m.gender ? gv(m.gender) : dash, yn(m.isVoter), m.linkedVoterNo || dash]),
      photo: v.photo,
    };
    return {
      type, title: `${title} — ${v.fullName}`, subtitle: `${v.voterNo} · ${formatCnic(v.cnic)} · ${v.constituencyCode}`,
      columns: [], rows: [], printedBy, printTime,
      orgName: settings.orgName, orgAddress: settings.orgAddress, footerNote: settings.reportFooter,
      orientation: orientation ?? d.orientation, total: 1, truncated: false, lang, labels, profile,
    };
  }

  if (type === "roll") {
    const data = await baseVoters(f);
    rows = data.map(({ v, code }) => [
      v.voterNo, v.fullName, v.fatherName || "—", formatCnic(v.cnic), gv(v.gender),
      String(ageFromDob(v.dob) ?? "—"), v.mobile || "—", code ?? "—",
      `${t(lang, "v.house")} ${v.houseNo || "—"}, ${t(lang, "v.street")} ${v.streetNo || "—"}`, gv(v.status),
    ]);
  } else if (type === "family") {
    const conds = voterConds(f);
    const data = await db
      .select({ m: familyMembers, v: voters, code: constituencies.code })
      .from(familyMembers)
      .innerJoin(voters, eq(familyMembers.voterId, voters.id))
      .leftJoin(constituencies, eq(voters.constituencyId, constituencies.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(voters.voterNo, familyMembers.id)
      .limit(ROW_CAP + 1);
    rows = data.map(({ m, v, code }) => [
      v.voterNo, v.fullName, formatCnic(v.cnic), m.name, m.cnic ? formatCnic(m.cnic) : "—",
      relV(m.relation), m.gender ? gv(m.gender) : "—", yn(m.isVoter), m.linkedVoterId ? `PV-${String(m.linkedVoterId).padStart(6, "0")}` : "—", code ?? "—",
    ]);
  } else if (type === "transfers") {
    const fromC = alias(constituencies, "fc");
    const toC = alias(constituencies, "tc");
    const decider = alias(users, "dc");
    const conds: SQL[] = [];
    if (f.status && ["Pending", "Approved", "Rejected"].includes(f.status)) conds.push(eq(voteTransfers.status, f.status));
    if (f.dateFrom) conds.push(gte(voteTransfers.transferDate, f.dateFrom));
    if (f.dateTo) conds.push(lte(voteTransfers.transferDate, f.dateTo));
    if (f.search) conds.push(or(ilike(voters.fullName, f.search), ilike(voters.cnic, f.search), ilike(voteTransfers.referenceNo, f.search)) as SQL);
    const data = await db
      .select({ t: voteTransfers, v: voters, fromCode: fromC.code, toCode: toC.code, by: decider.fullName })
      .from(voteTransfers)
      .innerJoin(voters, eq(voteTransfers.voterId, voters.id))
      .leftJoin(fromC, eq(voteTransfers.fromConstituencyId, fromC.id))
      .innerJoin(toC, eq(voteTransfers.toConstituencyId, toC.id))
      .leftJoin(decider, eq(voteTransfers.decidedBy, decider.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(voteTransfers.id))
      .limit(ROW_CAP + 1);
    rows = data.map(({ t: tr, v, fromCode, toCode, by }) => [
      tr.referenceNo, fmtDate(tr.transferDate), v.voterNo, v.fullName, formatCnic(v.cnic),
      fromCode ?? "—", toCode, gv(tr.status), by ?? "—", tr.reason || "—",
    ]);
    if (f.status) subtitleParts.push(`${t(lang, "r.statusF")}: ${gv(f.status)}`);
  } else if (type === "deceased") {
    const extra: SQL[] = [eq(voters.status, "Deceased")];
    if (f.dateFrom) extra.push(gte(voters.deceasedDate, f.dateFrom));
    if (f.dateTo) extra.push(lte(voters.deceasedDate, f.dateTo));
    const data = await baseVoters(f, extra);
    rows = data.map(({ v, code }) => [
      v.voterNo, v.fullName, formatCnic(v.cnic), gv(v.gender), code ?? "—",
      fmtDate(v.deceasedDate), String(ageFromDob(v.dob, v.deceasedDate) ?? "—"), fmtDate(v.memberSince),
    ]);
  } else if (type === "abroad") {
    const data = await baseVoters(f, [eq(voters.abroad, true)]);
    rows = data.map(({ v, code }) => [
      v.voterNo, v.fullName, formatCnic(v.cnic), v.country || "—", v.city || "—", v.mobile || "—", code ?? "—", fmtDate(v.memberSince),
    ]);
  } else if (type === "disability") {
    const data = await baseVoters(f, [eq(voters.disability, true)]);
    rows = data.map(({ v, code }) => [
      v.voterNo, v.fullName, formatCnic(v.cnic), gv(v.gender), tValue(lang, "dis", v.disabilityType) || "—", code ?? "—", v.mobile || "—", fmtDate(v.memberSince),
    ]);
  } else if (type === "cnic") {
    let data = await baseVoters(f);
    if (f.expiry) data = data.filter(({ v }) => cnicExpiryState(v.cnicExpiryDate, settings.cnicWarnDays) === f.expiry);
    rows = data.map(({ v, code }) => [
      v.voterNo, v.fullName, formatCnic(v.cnic), fmtDate(v.cnicIssueDate), fmtDate(v.cnicExpiryDate),
      validityV(cnicExpiryState(v.cnicExpiryDate, settings.cnicWarnDays)), nadraV(v.nadraStatus),
      v.nadraVerifiedAt ? fmtDateTime(v.nadraVerifiedAt) : "—", code ?? "—",
    ]);
    if (f.expiry) subtitleParts.push(`${t(lang, "r.validityF")}: ${validityV(f.expiry)}`);
    if (f.nadra) subtitleParts.push(`${t(lang, "r.nadraF")}: ${nadraV(f.nadra)}`);
  } else if (type === "summary") {
    const agg = await db
      .select({
        c: constituencies,
        total: sql<number>`count(${voters.id})::int`,
        male: sql<number>`count(*) filter (where ${voters.gender} = 'Male')::int`,
        female: sql<number>`count(*) filter (where ${voters.gender} = 'Female')::int`,
        active: sql<number>`count(*) filter (where ${voters.status} = 'Active')::int`,
        deceased: sql<number>`count(*) filter (where ${voters.status} = 'Deceased')::int`,
        abroad: sql<number>`count(*) filter (where ${voters.abroad} = true)::int`,
        disability: sql<number>`count(*) filter (where ${voters.disability} = true)::int`,
        face: sql<number>`count(*) filter (where ${voters.faceImage} <> '')::int`,
        thumb: sql<number>`count(*) filter (where ${voters.thumbImage} <> '')::int`,
      })
      .from(constituencies)
      .leftJoin(voters, eq(voters.constituencyId, constituencies.id))
      .groupBy(constituencies.id)
      .orderBy(constituencies.code);
    const pending = await db
      .select({ cid: voteTransfers.fromConstituencyId, count: sql<number>`count(*)::int` })
      .from(voteTransfers)
      .where(eq(voteTransfers.status, "Pending"))
      .groupBy(voteTransfers.fromConstituencyId);
    const pendingMap = new Map(pending.map((p) => [p.cid, p.count]));
    rows = agg.map((a) => [
      a.c.code, a.c.name, a.c.province, String(a.total), String(a.male), String(a.female),
      String(a.active), String(a.deceased), String(a.abroad), String(a.disability),
      String(a.face), String(a.thumb), String(pendingMap.get(a.c.id) ?? 0),
    ]);
  } else if (type === "audit") {
    const conds: SQL[] = [];
    if (f.action) conds.push(eq(auditLogs.action, f.action));
    if (f.search) conds.push(or(ilike(auditLogs.username, `%${f.search}%`), ilike(auditLogs.entity, `%${f.search}%`), ilike(auditLogs.entityId, `%${f.search}%`)) as SQL);
    if (f.dateFrom) conds.push(gte(auditLogs.createdAt, new Date(`${f.dateFrom}T00:00:00Z`)));
    if (f.dateTo) conds.push(lte(auditLogs.createdAt, new Date(`${f.dateTo}T23:59:59Z`)));
    const data = await db.select().from(auditLogs).where(conds.length ? and(...conds) : undefined).orderBy(desc(auditLogs.id)).limit(ROW_CAP + 1);
    rows = data.map((a) => [
      fmtDateTime(a.createdAt), a.username, a.action, a.entity || "—", a.entityId || "—", a.ip || "—",
      a.details ? JSON.stringify(a.details).slice(0, 400) : "—",
    ]);
    if (f.action) subtitleParts.push(`${t(lang, "r.actionF")}: ${f.action}`);
  }

  const ci = num(f.constituencyId);
  if (ci) {
    const [c] = await db.select().from(constituencies).where(eq(constituencies.id, ci));
    if (c) subtitleParts.unshift(`${t(lang, "r.constF")}: ${c.code} — ${c.name}`);
  }
  if (f.status && type === "roll") subtitleParts.push(`${t(lang, "r.statusF")}: ${gv(f.status)}`);
  if (f.gender) subtitleParts.push(`${t(lang, "r.genderF")}: ${gv(f.gender)}`);
  if (f.search) subtitleParts.push(`${t(lang, "r.searchF")}: "${f.search}"`);
  if (f.dateFrom || f.dateTo) subtitleParts.push(`${t(lang, "r.period")}: ${f.dateFrom || "…"} ← ${f.dateTo || "…"}`);

  const truncated = rows.length > ROW_CAP;
  if (truncated) rows = rows.slice(0, ROW_CAP);

  return {
    type, title, subtitle: subtitleParts.join("   ·   ") || t(lang, "r.allRecords"),
    columns, rows, printedBy, printTime,
    orgName: settings.orgName, orgAddress: settings.orgAddress, footerNote: settings.reportFooter,
    orientation: orientation ?? d.orientation, total: rows.length, truncated, lang, labels,
  };
}
