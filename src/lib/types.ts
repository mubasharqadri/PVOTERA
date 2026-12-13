import type { voters, familyMembers, constituencies, roles, users, auditLogs } from "@/db/schema";

export type Voter = typeof voters.$inferSelect;
export type VoterInsert = typeof voters.$inferInsert;
export type FamilyMember = typeof familyMembers.$inferSelect;
export type Constituency = typeof constituencies.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type SafeUser = Omit<UserRow, "passwordHash">;
export type AuditRow = typeof auditLogs.$inferSelect;

export interface SessionUser {
  userId: number;
  username: string;
  fullName: string;
  roleId: number;
  roleName: string;
  isAdmin: boolean;
}

export interface VoterListItem extends Voter {
  constituencyCode: string;
  constituencyName: string;
}

export interface FamilyRow extends FamilyMember {
  linkedVoterNo: string;
}

export interface TransferRow {
  id: number;
  referenceNo: string;
  voterId: number;
  voterNo: string;
  voterName: string;
  cnic: string;
  fromConstituencyId: number | null;
  fromCode: string;
  toConstituencyId: number;
  toCode: string;
  transferDate: string;
  reason: string;
  status: string;
  decidedByName: string;
  decidedAt: Date | null;
  decisionNote: string;
  createdAt: Date;
}

export interface VoterDetail {
  voter: VoterListItem;
  family: FamilyRow[];
  transfers: TransferRow[];
  audit: AuditRow[];
}

/* ── Reports ───────────────────────────────────────────────────────────── */

export type Orientation = "portrait" | "landscape";

export interface ReportColumn {
  key: string;
  label: string;
  labelUr: string;
  w: number;
  align?: "left" | "center" | "right";
}

export interface ReportLabels {
  printedBy: string;
  printTime: string;
  page: string;
  of: string;
  totalRecords: string;
  truncated: string;
}

export interface ProfileReport {
  sections: { title: string; fields: [string, string][] }[];
  familyHeader: string[];
  familyRows: string[][];
  photo: string;
}

export interface ReportPayload {
  type: string;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: string[][];
  printedBy: string;
  printTime: string;
  orgName: string;
  orgAddress: string;
  footerNote: string;
  orientation: Orientation;
  total: number;
  truncated: boolean;
  lang: "en" | "ur";
  labels: ReportLabels;
  profile?: ProfileReport;
}

export interface ReportMeta {
  type: string;
  menuKey: string;
  title: string;
  titleUr: string;
  desc: string;
  descUr: string;
  orientation: Orientation;
  filters: string[];
}

export interface FamilyInput {
  name: string;
  cnic: string;
  relation: string;
  gender: string;
  isVoter: boolean;
}
