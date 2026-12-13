import {
  pgTable,
  serial,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  date,
  jsonb,
  unique,
} from "drizzle-orm/pg-core";

/* ── Roles & granular per-menu permissions ─────────────────────────────── */

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 60 }).notNull().unique(),
  description: text("description").notNull().default(""),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: serial("id").primaryKey(),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    menuKey: varchar("menu_key", { length: 60 }).notNull(),
    canView: boolean("can_view").notNull().default(false),
    canAdd: boolean("can_add").notNull().default(false),
    canEdit: boolean("can_edit").notNull().default(false),
    canDelete: boolean("can_delete").notNull().default(false),
    canPrint: boolean("can_print").notNull().default(false),
    canExport: boolean("can_export").notNull().default(false),
    canImport: boolean("can_import").notNull().default(false),
  },
  (t) => [unique("role_menu_uq").on(t.roleId, t.menuKey)],
);

/* ── Users ─────────────────────────────────────────────────────────────── */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  email: varchar("email", { length: 160 }).notNull().default(""),
  roleId: integer("role_id")
    .notNull()
    .references(() => roles.id),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Constituencies ────────────────────────────────────────────────────── */

export const constituencies = pgTable("constituencies", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  type: varchar("type", { length: 20 }).notNull().default("National"),
  district: varchar("district", { length: 80 }).notNull().default(""),
  province: varchar("province", { length: 60 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Voters ────────────────────────────────────────────────────────────── */

export const voters = pgTable("voters", {
  id: serial("id").primaryKey(),
  voterNo: varchar("voter_no", { length: 20 }).notNull().unique(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  fatherName: varchar("father_name", { length: 120 }).notNull().default(""),
  gender: varchar("gender", { length: 10 }).notNull().default("Male"),
  cnic: varchar("cnic", { length: 13 }).notNull().unique(),
  cnicIssueDate: date("cnic_issue_date"),
  cnicExpiryDate: date("cnic_expiry_date"),
  nadraStatus: varchar("nadra_status", { length: 20 }).notNull().default("Unverified"),
  nadraVerifiedAt: timestamp("nadra_verified_at", { withTimezone: true }),
  nadraRef: varchar("nadra_ref", { length: 60 }).notNull().default(""),
  ntn: varchar("ntn", { length: 20 }).notNull().default(""),
  dob: date("dob"),
  mobile: varchar("mobile", { length: 20 }).notNull().default(""),
  streetNo: varchar("street_no", { length: 30 }).notNull().default(""),
  houseNo: varchar("house_no", { length: 30 }).notNull().default(""),
  permanentAddress: text("permanent_address").notNull().default(""),
  currentAddress: text("current_address").notNull().default(""),
  constituencyId: integer("constituency_id").references(() => constituencies.id),
  memberSince: date("member_since"),
  status: varchar("status", { length: 10 }).notNull().default("Active"),
  deceasedDate: date("deceased_date"),
  disability: boolean("disability").notNull().default(false),
  disabilityType: varchar("disability_type", { length: 30 }).notNull().default(""),
  disabilityDetails: text("disability_details").notNull().default(""),
  abroad: boolean("abroad").notNull().default(false),
  country: varchar("country", { length: 60 }).notNull().default(""),
  city: varchar("city", { length: 60 }).notNull().default(""),
  education: varchar("education", { length: 40 }).notNull().default(""),
  occupation: varchar("occupation", { length: 40 }).notNull().default(""),
  businessName: varchar("business_name", { length: 120 }).notNull().default(""),
  photo: text("photo").notNull().default(""),
  faceImage: text("face_image").notNull().default(""),
  thumbImage: text("thumb_image").notNull().default(""),
  faceEnrolledAt: timestamp("face_enrolled_at", { withTimezone: true }),
  thumbEnrolledAt: timestamp("thumb_enrolled_at", { withTimezone: true }),
  notes: text("notes").notNull().default(""),
  createdBy: integer("created_by"),
  updatedBy: integer("updated_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── CNIC family members (NADRA family tree) ───────────────────────────── */

export const familyMembers = pgTable("family_members", {
  id: serial("id").primaryKey(),
  voterId: integer("voter_id")
    .notNull()
    .references(() => voters.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  cnic: varchar("cnic", { length: 13 }).notNull().default(""),
  relation: varchar("relation", { length: 30 }).notNull().default("Other"),
  gender: varchar("gender", { length: 10 }).notNull().default(""),
  isVoter: boolean("is_voter").notNull().default(false),
  linkedVoterId: integer("linked_voter_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Vote transfers between constituencies (approval workflow) ─────────── */

export const voteTransfers = pgTable("vote_transfers", {
  id: serial("id").primaryKey(),
  referenceNo: varchar("reference_no", { length: 30 }).notNull().default(""),
  voterId: integer("voter_id")
    .notNull()
    .references(() => voters.id, { onDelete: "cascade" }),
  fromConstituencyId: integer("from_constituency_id").references(() => constituencies.id),
  toConstituencyId: integer("to_constituency_id")
    .notNull()
    .references(() => constituencies.id),
  transferDate: date("transfer_date").notNull(),
  reason: text("reason").notNull().default(""),
  status: varchar("status", { length: 10 }).notNull().default("Pending"),
  decidedBy: integer("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note").notNull().default(""),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Audit trail ───────────────────────────────────────────────────────── */

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  username: varchar("username", { length: 60 }).notNull().default("system"),
  action: varchar("action", { length: 40 }).notNull(),
  entity: varchar("entity", { length: 40 }).notNull().default(""),
  entityId: varchar("entity_id", { length: 40 }).notNull().default(""),
  details: jsonb("details"),
  ip: varchar("ip", { length: 60 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Application settings (key / value) ────────────────────────────────── */

export const appSettings = pgTable("app_settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
