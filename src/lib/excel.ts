import readXlsxFile from "read-excel-file/node";
import { type Cell } from "write-excel-file/node";
import { db } from "@/db";
import { voters, constituencies, voteTransfers } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  voterConditions,
  validateVoterBody,
  createVoter,
  updateVoter,
  type VoterFilters,
  type CleanVoter,
} from "@/lib/voters";
import { GENDERS, EDUCATIONS, OCCUPATIONS, DISABILITY_TYPES } from "@/lib/constants";
import { cleanCnic, ageFromDob, pakistanNow, fmtDate } from "@/lib/cnic";
import { t, type Lang } from "@/lib/i18n";
import { logAudit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { txt, head, metaRows, xlsxBuffer } from "@/lib/report-excel";
import { buildCsv } from "@/lib/report-csv";
import type { SessionUser, VoterListItem } from "@/lib/types";

/* ── Canonical column set (export = import template, EN + UR headers) ──── */

interface ExportColumn {
  dictKey: string;
  width: number;
  get: (v: VoterListItem) => string;
  importKey?: string;
}

const yn = (b: boolean) => (b ? "Yes" : "No");

export const VOTER_COLUMNS: ExportColumn[] = [
  { dictKey: "c.voterNo", width: 12, get: (v) => v.voterNo },
  { dictKey: "v.fullName", width: 22, get: (v) => v.fullName, importKey: "fullName" },
  { dictKey: "v.fatherShort", width: 22, get: (v) => v.fatherName, importKey: "fatherName" },
  { dictKey: "c.gender", width: 10, get: (v) => v.gender, importKey: "gender" },
  { dictKey: "v.cnic", width: 17, get: (v) => v.cnic, importKey: "cnic" },
  { dictKey: "v.cnicIssue", width: 15, get: (v) => v.cnicIssueDate ?? "", importKey: "cnicIssueDate" },
  { dictKey: "v.cnicExpiry", width: 15, get: (v) => v.cnicExpiryDate ?? "", importKey: "cnicExpiryDate" },
  { dictKey: "v.ntnShort", width: 12, get: (v) => v.ntn, importKey: "ntn" },
  { dictKey: "v.dob", width: 14, get: (v) => v.dob ?? "", importKey: "dob" },
  { dictKey: "c.age", width: 7, get: (v) => String(ageFromDob(v.dob) ?? "") },
  { dictKey: "c.mobile", width: 14, get: (v) => v.mobile, importKey: "mobile" },
  { dictKey: "v.street", width: 9, get: (v) => v.streetNo, importKey: "streetNo" },
  { dictKey: "v.house", width: 9, get: (v) => v.houseNo, importKey: "houseNo" },
  { dictKey: "v.permAddress", width: 40, get: (v) => v.permanentAddress, importKey: "permanentAddress" },
  { dictKey: "v.currAddress", width: 40, get: (v) => v.currentAddress, importKey: "currentAddress" },
  { dictKey: "v.constCode", width: 16, get: (v) => v.constituencyCode, importKey: "constituencyCode" },
  { dictKey: "v.memberSinceShort", width: 13, get: (v) => v.memberSince ?? "", importKey: "memberSince" },
  { dictKey: "c.status", width: 10, get: (v) => v.status, importKey: "status" },
  { dictKey: "v.dateOfDeath", width: 13, get: (v) => v.deceasedDate ?? "", importKey: "deceasedDate" },
  { dictKey: "v.disability", width: 10, get: (v) => yn(v.disability), importKey: "disability" },
  { dictKey: "v.disabilityType", width: 14, get: (v) => v.disabilityType, importKey: "disabilityType" },
  { dictKey: "v.disDetails", width: 36, get: (v) => v.disabilityDetails, importKey: "disabilityDetails" },
  { dictKey: "v.abroad", width: 9, get: (v) => yn(v.abroad), importKey: "abroad" },
  { dictKey: "v.country", width: 20, get: (v) => v.country, importKey: "country" },
  { dictKey: "v.city", width: 14, get: (v) => v.city, importKey: "city" },
  { dictKey: "v.education", width: 15, get: (v) => v.education, importKey: "education" },
  { dictKey: "v.occupation", width: 14, get: (v) => v.occupation, importKey: "occupation" },
  { dictKey: "v.business", width: 24, get: (v) => v.businessName, importKey: "businessName" },
  { dictKey: "v.nadraStatus", width: 15, get: (v) => v.nadraStatus },
  { dictKey: "v.faceEnr", width: 12, get: (v) => (v.faceEnrolledAt ? "Yes" : "No") },
  { dictKey: "v.thumbEnr", width: 13, get: (v) => (v.thumbEnrolledAt ? "Yes" : "No") },
  { dictKey: "c.notes", width: 30, get: (v) => v.notes, importKey: "notes" },
];

const headers = (lang: Lang) => VOTER_COLUMNS.map((c) => t(lang, c.dictKey));
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

async function fetchVoterItems(f: VoterFilters): Promise<VoterListItem[]> {
  const conds = voterConditions(f);
  const rows = await db
    .select({ v: voters, code: constituencies.code, cname: constituencies.name })
    .from(voters)
    .leftJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(voters.voterNo)
    .limit(20000);
  return rows.map((r) => ({ ...r.v, constituencyCode: r.code ?? "", constituencyName: r.cname ?? "" }));
}

/* ── Exports (Excel + CSV, bilingual headers, canonical data values) ───── */

export async function exportVotersWorkbook(f: VoterFilters, user: SessionUser, lang: Lang): Promise<{ buffer: Buffer; count: number }> {
  const settings = await getSettings();
  const items = await fetchVoterItems(f);
  const data: Cell[][] = [
    ...metaRows(settings.orgName, t(lang, "i.fullRegistry"), `${user.fullName} (${user.username})`, pakistanNow(), `${items.length} ${t(lang, "c.records")}`),
    headers(lang).map((h) => head(h)),
    ...items.map((v) => VOTER_COLUMNS.map((c) => txt(c.get(v), { borderColor: "#D7E2DC", borderStyle: "thin" }))),
  ];
  const buffer = await xlsxBuffer(data, {
    sheet: lang === "ur" ? "ووٹرز" : "Voters",
    columns: VOTER_COLUMNS.map((c) => ({ width: c.width })),
    stickyRowsCount: 6,
    landscape: true,
    rtl: lang === "ur",
  });
  await logAudit({ userId: user.userId, username: user.username, action: "EXPORT", entity: "voters", details: { format: "xlsx", lang, records: items.length, filters: f } });
  return { buffer, count: items.length };
}

export async function exportVotersCsv(f: VoterFilters, user: SessionUser, lang: Lang): Promise<{ csv: string; count: number }> {
  const items = await fetchVoterItems(f);
  const csv = buildCsv(headers(lang), items.map((v) => VOTER_COLUMNS.map((c) => c.get(v))));
  await logAudit({ userId: user.userId, username: user.username, action: "EXPORT", entity: "voters", details: { format: "csv", lang, records: items.length, filters: f } });
  return { csv, count: items.length };
}

export async function templateWorkbook(lang: Lang): Promise<Buffer> {
  const examples = [
    ["", "Example Male Voter", "Father Name", "Male", "6110198765431", "2020-01-01", "2030-01-01", "", "1990-01-01", "", "03001234567", "12", "45", "House 45, Street 12, Islamabad", "House 45, Street 12, Islamabad", "NA-1", "2020-03-01", "Active", "", "No", "", "", "No", "", "", "Bachelor", "Service", "", "", "", "", ""],
    ["", "Example Female Voter", "Father Name", "Female", "3520198765432", "2021-06-15", "2031-06-15", "", "1995-05-15", "", "03211234567", "7", "88", "House 88, Street 7, Rawalpindi", "House 88, Street 7, Rawalpindi", "NA-3", "2021-07-01", "Active", "", "Yes", "Physical", "معذوری — جسمانی", "No", "", "", "Intermediate", "Business", "Sample Store", "", "", "", "Leave Voter No / Age / NADRA / Enrolled columns empty — they are system generated."],
  ];
  const data: Cell[][] = [
    [txt(`Paradise VoteRoll — ${t(lang, "i.template")}`, { fontWeight: "bold", fontSize: 13 })],
    [txt(t(lang, "i.step1"))],
    [txt(t(lang, "i.step2"))],
    [txt("")],
    headers(lang).map((h) => head(h)),
    ...examples.map((row) => row.map((v) => txt(v, { borderColor: "#D7E2DC", borderStyle: "thin" }))),
  ];
  return xlsxBuffer(data, {
    sheet: lang === "ur" ? "ٹیمپلیٹ" : "Voters Template",
    columns: VOTER_COLUMNS.map((c) => ({ width: c.width })),
    stickyRowsCount: 5,
    landscape: true,
    rtl: lang === "ur",
  });
}

async function fetchTransferRows() {
  const fromC = alias(constituencies, "fc");
  const toC = alias(constituencies, "tc");
  return db
    .select({ t: voteTransfers, v: voters, fromCode: fromC.code, toCode: toC.code })
    .from(voteTransfers)
    .innerJoin(voters, eq(voteTransfers.voterId, voters.id))
    .leftJoin(fromC, eq(voteTransfers.fromConstituencyId, fromC.id))
    .innerJoin(toC, eq(voteTransfers.toConstituencyId, toC.id))
    .orderBy(voteTransfers.id);
}

const transferHeaders = (lang: Lang) => [
  t(lang, "c.reference"), t(lang, "v.transferDate"), t(lang, "c.voterNo"), t(lang, "v.voter"), t(lang, "v.cnic"),
  t(lang, "c.from"), t(lang, "c.to"), t(lang, "c.status"), t(lang, "c.reason"),
];

export async function transfersWorkbook(user: SessionUser, lang: Lang): Promise<Buffer> {
  const settings = await getSettings();
  const rows = await fetchTransferRows();
  const data: Cell[][] = [
    ...metaRows(settings.orgName, t(lang, "r.transfers.title"), `${user.fullName} (${user.username})`, pakistanNow(), `${rows.length} ${t(lang, "c.records")}`),
    transferHeaders(lang).map((h) => head(h)),
    ...rows.map(({ t: tr, v, fromCode, toCode }) =>
      [tr.referenceNo, fmtDate(tr.transferDate), v.voterNo, v.fullName, v.cnic, fromCode ?? "—", toCode, tr.status, tr.reason].map((x) => txt(x, { borderColor: "#D7E2DC", borderStyle: "thin" })),
    ),
  ];
  const buffer = await xlsxBuffer(data, {
    sheet: lang === "ur" ? "منتقلیاں" : "Transfers",
    columns: [12, 14, 12, 22, 17, 10, 10, 10, 40].map((width) => ({ width })),
    stickyRowsCount: 6,
    landscape: true,
    rtl: lang === "ur",
  });
  await logAudit({ userId: user.userId, username: user.username, action: "EXPORT", entity: "transfers", details: { format: "xlsx", lang, records: rows.length } });
  return buffer;
}

export async function transfersCsv(user: SessionUser, lang: Lang): Promise<string> {
  const rows = await fetchTransferRows();
  const csv = buildCsv(
    transferHeaders(lang),
    rows.map(({ t: tr, v, fromCode, toCode }) => [tr.referenceNo, fmtDate(tr.transferDate), v.voterNo, v.fullName, v.cnic, fromCode ?? "—", toCode, tr.status, tr.reason]),
  );
  await logAudit({ userId: user.userId, username: user.username, action: "EXPORT", entity: "transfers", details: { format: "csv", lang, records: rows.length } });
  return csv;
}

/* ── Import (accepts English AND Urdu headers / value labels) ──────────── */

export interface ImportRow {
  row: number;
  body: Record<string, unknown>;
}
export interface ImportError {
  row: number;
  message: string;
}

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).trim();
}

function cellDate(cell: unknown): string {
  if (cell === null || cell === undefined || cell === "") return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "number") {
    const d = new Date(Math.round((cell - 25569) * 86400000));
    return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
  }
  const s = String(cell).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toISOString().slice(0, 10);
}

function cellBool(cell: unknown): boolean {
  if (typeof cell === "boolean") return cell;
  const s = cellText(cell).toLowerCase();
  return s === "yes" || s === "true" || s === "1" || s === "ہاں";
}

function titleCase(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
}

/** Map a localized value back to its canonical English form. */
function canon(prefix: string, list: string[], value: string): string {
  if (!value) return value;
  if (list.includes(value)) return value;
  for (const candidate of list) {
    if (t("ur", `${prefix}.${candidate.toLowerCase()}`) === value) return candidate;
  }
  return value;
}

type CellVal = string | number | boolean | Date | null;

export async function parseImport(buffer: Buffer): Promise<{ total: number; valid: ImportRow[]; errors: ImportError[] }> {
  // read-excel-file v6 returns [{ sheet, data }] — accept both shapes defensively.
  const parsed = (await readXlsxFile(buffer)) as unknown as CellVal[][] | { sheet: string; data: CellVal[][] }[];
  const rows: CellVal[][] = Array.isArray(parsed[0])
    ? (parsed as CellVal[][])
    : ((parsed as { sheet: string; data: CellVal[][] }[])[0]?.data ?? []);
  if (!rows.length) throw new Error("The workbook is empty.");

  // Auto-detect the header row (English or Urdu) within the first 12 rows.
  const enNorm = headers("en").map(norm);
  const urNorm = headers("ur").map(norm);
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const normed = rows[i].map((c) => norm(cellText(c)));
    const hits = enNorm.filter((h) => normed.includes(h)).length + urNorm.filter((h) => normed.includes(h) && !enNorm.includes(h)).length;
    if (hits >= 5) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0)
    throw new Error("Could not locate the header row (Full Name / Gender / CNIC … or their Urdu equivalents). Download the template for the exact format.");
  const headerCells = rows[headerIdx].map((h) => norm(cellText(h)));
  const indexOf = (col: ExportColumn) => {
    const en = headerCells.indexOf(norm(t("en", col.dictKey)));
    if (en >= 0) return en;
    return headerCells.indexOf(norm(t("ur", col.dictKey)));
  };

  const requiredKeys = ["fullName", "gender", "cnic", "dob", "constituencyCode"];
  const missing = VOTER_COLUMNS.filter((c) => c.importKey && requiredKeys.includes(c.importKey) && indexOf(c) < 0);
  if (missing.length)
    throw new Error(`Missing required column(s): ${missing.map((c) => t("en", c.dictKey)).join(", ")}. Download the template for the exact format.`);

  const constRows = await db.select({ id: constituencies.id, code: constituencies.code }).from(constituencies);
  const constMap = new Map(constRows.map((c) => [c.code.toUpperCase(), c.id]));

  const valid: ImportRow[] = [];
  const errors: ImportError[] = [];
  let total = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i] as unknown[];
    if (row.every((c) => cellText(c) === "")) continue;
    total += 1;
    const excelRow = i + 1;
    const get = (dictKey: string) => {
      const col = VOTER_COLUMNS.find((c) => c.dictKey === dictKey);
      const idx = col ? indexOf(col) : -1;
      return idx >= 0 ? row[idx] : null;
    };
    const body: Record<string, unknown> = {};
    for (const col of VOTER_COLUMNS) {
      if (!col.importKey) continue;
      const raw = get(col.dictKey);
      switch (col.importKey) {
        case "cnic":
          body.cnic = cleanCnic(cellText(raw));
          break;
        case "gender":
          body.gender = canon("c", GENDERS, titleCase(cellText(raw)));
          break;
        case "status":
          body.status = canon("c", ["Active", "Deceased"], titleCase(cellText(raw))) || "Active";
          break;
        case "education":
          body.education = canon("edu", EDUCATIONS, cellText(raw));
          break;
        case "occupation":
          body.occupation = canon("occ", OCCUPATIONS, cellText(raw));
          break;
        case "disabilityType":
          body.disabilityType = canon("dis", DISABILITY_TYPES, cellText(raw));
          break;
        case "disability":
        case "abroad":
          body[col.importKey] = cellBool(raw);
          break;
        case "cnicIssueDate":
        case "cnicExpiryDate":
        case "dob":
        case "memberSince":
        case "deceasedDate":
          body[col.importKey] = cellDate(raw);
          break;
        case "constituencyCode": {
          const code = cellText(raw).toUpperCase();
          const cid = constMap.get(code);
          if (!cid) errors.push({ row: excelRow, message: `Unknown constituency code "${code || "(empty)"}".` });
          else body.constituencyId = cid;
          break;
        }
        default:
          body[col.importKey] = cellText(raw);
      }
    }
    if (!cellText(get("v.fullName"))) errors.push({ row: excelRow, message: "Full Name is required." });
    if (!cellText(get("v.cnic"))) errors.push({ row: excelRow, message: "CNIC is required." });
    if (errors.some((e) => e.row === excelRow)) continue;
    valid.push({ row: excelRow, body });
  }
  return { total, valid, errors };
}

export interface ReadyRow {
  row: number;
  clean: CleanVoter;
  existingId?: number;
}

export async function validateImportRows(
  valid: ImportRow[],
  mode: "skip" | "update",
): Promise<{ ready: ReadyRow[]; skipped: { row: number; cnic: string }[]; errors: ImportError[] }> {
  const ready: ReadyRow[] = [];
  const skipped: { row: number; cnic: string }[] = [];
  const errors: ImportError[] = [];
  for (const item of valid) {
    const cnic = String(item.body.cnic ?? "");
    const dup = await db.select({ id: voters.id }).from(voters).where(eq(voters.cnic, cnic));
    const existingId = dup[0]?.id;
    if (existingId && mode === "skip") {
      skipped.push({ row: item.row, cnic });
      continue;
    }
    const { errors: verrs, clean } = await validateVoterBody(item.body, existingId);
    if (!clean) {
      const first = Object.entries(verrs)[0];
      errors.push({ row: item.row, message: first ? `${first[0]}: ${first[1]}` : "Validation failed." });
      continue;
    }
    ready.push({ row: item.row, clean, existingId });
  }
  return { ready, skipped, errors };
}

export async function commitImport(ready: ReadyRow[], mode: "skip" | "update", user: SessionUser, fileName: string): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;
  for (const item of ready) {
    if (item.existingId) {
      await updateVoter(item.existingId, item.clean, user);
      updated += 1;
    } else {
      await createVoter(item.clean, user);
      created += 1;
    }
  }
  await logAudit({
    userId: user.userId,
    username: user.username,
    action: "IMPORT",
    entity: "voters",
    details: { fileName, mode, created, updated },
  });
  return { created, updated };
}
