import { db } from "@/db";
import {
  roles,
  rolePermissions,
  users,
  constituencies,
  voters,
  familyMembers,
  voteTransfers,
  appSettings,
} from "@/db/schema";
import { sql } from "drizzle-orm";
import { MENUS } from "@/lib/menus";
import type { Flag } from "@/lib/menus";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { todayIso } from "@/lib/cnic";
import type { VoterInsert } from "@/lib/types";

let bootPromise: Promise<void> | null = null;

/** Runs once per process; safe to call from health, login and the app shell. */
export function ensureBootstrap(): Promise<void> {
  if (!bootPromise) {
    bootPromise = doBoot().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }
  return bootPromise;
}

type Grants = Record<string, Flag[]>;

function reportGrants(flags: Flag[]): Grants {
  const g: Grants = {};
  for (const m of MENUS) if (m.group === "Reports") g[m.key] = flags;
  return g;
}

async function doBoot(): Promise<void> {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if (count > 0) return;

  /* ── Roles ── */
  const roleSpecs: { name: string; description: string; isSystem: boolean; grants: Grants | "ALL" }[] = [
    {
      name: "Administrator",
      description: "Unrestricted system control, including users, roles, settings and security.",
      isSystem: true,
      grants: "ALL",
    },
    {
      name: "Election Manager",
      description: "Full registry operations: voters, transfers, verification, biometrics, data exchange and every report.",
      isSystem: false,
      grants: {
        dashboard: ["view"],
        voters: ["view", "add", "edit", "delete", "print", "export"],
        transfers: ["view", "add", "edit", "delete", "export"],
        constituencies: ["view", "add", "edit"],
        verification: ["view", "edit"],
        biometrics: ["view", "edit", "delete"],
        "import-export": ["view", "import", "export"],
        users: ["view"],
        roles: ["view"],
        audit: ["view", "print", "export"],
        settings: ["view"],
        docs: ["view"],
        ...reportGrants(["view", "print", "export"]),
      },
    },
    {
      name: "Data Entry Operator",
      description: "Registers and maintains voters and biometrics. No deletions, no security administration.",
      isSystem: false,
      grants: {
        dashboard: ["view"],
        voters: ["view", "add", "edit", "print", "export"],
        transfers: ["view", "add"],
        constituencies: ["view"],
        verification: ["view", "edit"],
        biometrics: ["view", "edit"],
        "import-export": ["view", "import"],
        docs: ["view"],
        ...reportGrants(["view", "print"]),
      },
    },
    {
      name: "Viewer",
      description: "Read-only inspection with report viewing, printing and exports.",
      isSystem: false,
      grants: {
        dashboard: ["view"],
        voters: ["view", "print"],
        transfers: ["view"],
        constituencies: ["view"],
        docs: ["view"],
        ...reportGrants(["view", "print", "export"]),
      },
    },
  ];

  const roleIds: Record<string, number> = {};
  for (const spec of roleSpecs) {
    const [row] = await db
      .insert(roles)
      .values({ name: spec.name, description: spec.description, isSystem: spec.isSystem })
      .onConflictDoNothing()
      .returning({ id: roles.id });
    const id = row?.id ?? (await db.select({ id: roles.id }).from(roles).where(sql`${roles.name} = ${spec.name}`))[0].id;
    roleIds[spec.name] = id;
    const grants: Grants =
      spec.grants === "ALL"
        ? Object.fromEntries(MENUS.map((m) => [m.key, [...m.flags]]))
        : spec.grants;
    for (const menu of MENUS) {
      const allowed = new Set(grants[menu.key] ?? []);
      await db.insert(rolePermissions).values({
        roleId: id,
        menuKey: menu.key,
        canView: allowed.has("view"),
        canAdd: allowed.has("add"),
        canEdit: allowed.has("edit"),
        canDelete: allowed.has("delete"),
        canPrint: allowed.has("print"),
        canExport: allowed.has("export"),
        canImport: allowed.has("import"),
      }).onConflictDoNothing();
    }
  }

  /* ── Administrator account ── */
  const [admin] = await db
    .insert(users)
    .values({
      username: "admin",
      passwordHash: await hashPassword("Admin@123"),
      fullName: "System Administrator",
      email: "admin@paradise-voteroll.local",
      roleId: roleIds["Administrator"],
      isActive: true,
    })
    .returning({ id: users.id });

  /* ── Constituencies ── */
  const constSpecs: [string, string, string, string, string][] = [
    ["NA-1", "Islamabad-I", "National", "Islamabad", "Islamabad Capital Territory"],
    ["NA-2", "Islamabad-II", "National", "Islamabad", "Islamabad Capital Territory"],
    ["NA-3", "Rawalpindi-I", "National", "Rawalpindi", "Punjab"],
    ["PP-1", "Punjab-I", "Provincial", "Lahore", "Punjab"],
    ["PP-2", "Punjab-II", "Provincial", "Faisalabad", "Punjab"],
    ["PS-1", "Sindh-I", "Provincial", "Karachi South", "Sindh"],
    ["PK-1", "Khyber-I", "Provincial", "Peshawar", "Khyber Pakhtunkhwa"],
    ["PB-1", "Balochistan-I", "Provincial", "Quetta", "Balochistan"],
  ];
  const constIds: number[] = [];
  for (const [code, name, type, district, province] of constSpecs) {
    const [row] = await db
      .insert(constituencies)
      .values({ code, name, type, district, province })
      .onConflictDoNothing()
      .returning({ id: constituencies.id });
    constIds.push(row?.id ?? (await db.select({ id: constituencies.id }).from(constituencies).where(sql`${constituencies.code} = ${code}`))[0].id);
  }

  /* ── Demo voters ── */
  const soon = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);
  const past = new Date(Date.now() - 200 * 86400000).toISOString().slice(0, 10);
  const issueForSoon = new Date(Date.now() - 10 * 365.25 * 86400000 + 45 * 86400000).toISOString().slice(0, 10);

  type Extra = Partial<VoterInsert>;
  const seeds: [string, string, "Male" | "Female", string, string, number, Extra][] = [
    ["Ahmed Raza", "Raza Muhammad", "Male", "6110112345671", "1985-03-14", 0, { education: "Intermediate", occupation: "Business", businessName: "Raza Traders" }],
    ["Fatima Bibi", "Ghulam Nabi", "Female", "6110112345674", "1990-07-22", 0, { education: "Primary", occupation: "Unemployed", disability: true, disabilityType: "Physical", disabilityDetails: "معذوری — جسمانی (Physical disability, lower limb)" }],
    ["Muhammad Usman", "Usman Ghani", "Male", "6110122334455", "1978-11-02", 0, { education: "Bachelor", occupation: "Service", abroad: true, country: "United Arab Emirates", city: "Dubai" }],
    ["Ayesha Khan", "Sajjad Khan", "Female", "6120133445566", "1995-01-30", 1, { education: "Master", occupation: "Business", businessName: "Khan Boutique" }],
    ["Ali Hassan", "Hassan Ali", "Male", "6120144556677", "1962-05-10", 1, { education: "Matric", occupation: "Retired", status: "Deceased", deceasedDate: "2024-12-01" }],
    ["Zainab Tariq", "Tariq Aziz", "Female", "6120155667788", "1988-09-17", 1, { education: "Intermediate", occupation: "Service", cnicIssueDate: "2013-04-01", cnicExpiryDate: past }],
    ["Hassan Mahmood", "Mahmood Alam", "Male", "3520166778899", "1999-04-05", 2, { education: "Bachelor", occupation: "Student", cnicIssueDate: issueForSoon, cnicExpiryDate: soon }],
    ["Sana Malik", "Malik Riaz", "Female", "3520177889900", "1993-12-11", 2, { education: "MPhil", occupation: "Service", abroad: true, country: "United Kingdom", city: "London" }],
    ["Bilal Ahmed", "Ahmed Din", "Male", "3520288990011", "1980-06-25", 3, { education: "Intermediate", occupation: "Business", businessName: "Ahmed Autos", ntn: "1234567-8" }],
    ["Nadia Perveen", "Pervez Ilahi", "Female", "3520299001122", "1975-08-08", 3, { education: "Matric", occupation: "Unemployed", disability: true, disabilityType: "Visual", disabilityDetails: "معذوری — بصارت (Visual impairment)" }],
    ["Imran Shafiq", "Shafiq Ur Rehman", "Male", "3310310112233", "1969-02-19", 4, { education: "Middle", occupation: "Agriculture", status: "Deceased", deceasedDate: "2023-06-15" }],
    ["Rabia Anwar", "Anwar Hussain", "Female", "3310321223344", "2000-10-21", 4, { education: "Bachelor", occupation: "Student" }],
    ["Tariq Mehmood", "Mehmood Akhtar", "Male", "4210132334455", "1958-03-03", 5, { education: "Primary", occupation: "Retired", abroad: true, country: "Saudi Arabia", city: "Riyadh" }],
    ["Shazia Bano", "Muhammad Yousuf", "Female", "4210143445566", "1982-07-29", 5, { education: "Intermediate", occupation: "Service" }],
    ["Kamran Akmal", "Akmal Saeed", "Male", "4210154556677", "1991-09-09", 5, { education: "Bachelor", occupation: "Business", businessName: "Akmal Sports", ntn: "7654321-0" }],
    ["Gulnaz Bibi", "Sher Alam", "Female", "1730165667788", "1955-04-18", 6, { education: "None", occupation: "Unemployed", status: "Deceased", deceasedDate: "2022-01-20" }],
    ["Noor Alam", "Alam Khan", "Male", "1730176778899", "1987-12-30", 6, { education: "Matric", occupation: "Agriculture" }],
    ["Farida Yousaf", "Yousaf Jamal", "Female", "1730187889900", "1996-06-06", 6, { education: "Master", occupation: "Service", abroad: true, country: "United States", city: "Houston" }],
    ["Shahid Iqbal", "Iqbal Ahmed", "Male", "5630198990011", "1972-10-14", 7, { education: "Intermediate", occupation: "Business", businessName: "Iqbal General Store" }],
    ["Mahnoor Shah", "Syed Shah", "Female", "5630109001122", "2002-02-27", 7, { education: "Intermediate", occupation: "Student" }],
    ["Abdul Rehman", "Rehmat Ullah", "Male", "6110119112233", "1948-08-15", 0, { education: "Primary", occupation: "Retired", status: "Deceased", deceasedDate: "2021-09-09" }],
    ["Kiran Shahzad", "Shahzad Butt", "Female", "3520120223344", "1989-05-26", 2, { education: "Bachelor", occupation: "Service" }],
    ["Waseem Abbas", "Abbas Ali", "Male", "3520231334455", "1983-01-12", 3, { education: "Matric", occupation: "Business", businessName: "Abbas Electronics" }],
    ["Hina Qureshi", "Qureshi Ahmed", "Female", "6120142445566", "1994-11-19", 1, { education: "Master", occupation: "Service" }],
    ["Junaid Aslam", "Aslam Pervez", "Male", "3310353556677", "1997-07-07", 4, { education: "Bachelor", occupation: "Service" }],
    ["Samina Akhtar", "Akhtar Munir", "Female", "4210164667788", "1968-03-25", 5, { education: "Middle", occupation: "Unemployed", disability: true, disabilityType: "Hearing", disabilityDetails: "معذوری — سماعت (Hearing impairment)" }],
  ];

  const voterIds: number[] = [];
  const idByCnic = new Map<string, number>();
  for (let i = 0; i < seeds.length; i++) {
    const [name, father, gender, cnic, dob, ci, extra] = seeds[i];
    const district = constSpecs[ci][3];
    const province = constSpecs[ci][4];
    const street = String(5 + (i % 40));
    const house = String(100 + i * 7);
    const issueYear = 15 + (i % 6);
    const base: VoterInsert = {
      voterNo: `PV-${String(i + 1).padStart(6, "0")}`,
      fullName: name,
      fatherName: father,
      gender,
      cnic,
      cnicIssueDate: `20${issueYear}-05-10`,
      cnicExpiryDate: `20${issueYear + 10}-05-10`,
      dob,
      mobile: `03${String(123456789 + i * 111111).slice(0, 9)}`,
      streetNo: street,
      houseNo: house,
      permanentAddress: `House ${house}, Street ${street}, ${district}, ${province}`,
      currentAddress: `House ${house}, Street ${street}, ${district}, ${province}`,
      constituencyId: constIds[ci],
      memberSince: `20${String(8 + (i % 15)).padStart(2, "0")}-03-01`,
      status: "Active",
      createdBy: admin.id,
      updatedBy: admin.id,
      ...extra,
    };
    if (base.abroad) base.currentAddress = `${base.city}, ${base.country}`;
    if (i % 3 === 0) {
      base.nadraStatus = "Format Verified";
      base.nadraVerifiedAt = new Date();
      base.nadraRef = `OFF-SEED-${String(i + 1).padStart(3, "0")}`;
    }
    const [row] = await db.insert(voters).values(base).returning({ id: voters.id });
    voterIds.push(row.id);
    idByCnic.set(cnic, row.id);
  }

  /* ── CNIC family members (auto-linked by CNIC) ── */
  const famSpecs: [number, string, string, string, "Male" | "Female"][] = [
    [0, "Fatima Bibi", "6110112345674", "Spouse", "Female"],
    [0, "Hamza Ahmed", "", "Son", "Male"],
    [0, "Abdul Rehman", "6110119112233", "Father", "Male"],
    [3, "Tariq Mehmood", "4210132334455", "Father", "Male"],
    [3, "Hina Qureshi", "6120142445566", "Sister", "Female"],
    [8, "Nadia Perveen", "3520299001122", "Spouse", "Female"],
    [8, "Bilal Junior", "", "Son", "Male"],
    [13, "Shahid Iqbal", "5630198990011", "Spouse", "Male"],
    [13, "Mahnoor Shah", "5630109001122", "Daughter", "Female"],
    [16, "Gulnaz Bibi", "1730165667788", "Mother", "Female"],
  ];
  for (const [vi, name, cnic, relation, gender] of famSpecs) {
    const linked = cnic ? idByCnic.get(cnic) : undefined;
    await db.insert(familyMembers).values({
      voterId: voterIds[vi],
      name,
      cnic,
      relation,
      gender,
      isVoter: Boolean(linked),
      linkedVoterId: linked ?? null,
    });
  }

  /* ── Vote transfers: two approved, two pending ── */
  const transferSpecs = [
    { vi: 22, from: constIds[4], to: constIds[3], date: "2025-11-10", reason: "Permanent residence moved to Lahore.", status: "Approved" },
    { vi: 7, from: constIds[0], to: constIds[2], date: "2025-08-15", reason: "Family relocation to Rawalpindi.", status: "Approved" },
    { vi: 23, from: constIds[1], to: constIds[0], date: todayIso(), reason: "Marriage — relocated to Islamabad-I.", status: "Pending" },
    { vi: 24, from: constIds[4], to: constIds[5], date: todayIso(), reason: "Employment transfer to Karachi.", status: "Pending" },
  ];
  for (let i = 0; i < transferSpecs.length; i++) {
    const t = transferSpecs[i];
    await db.insert(voteTransfers).values({
      referenceNo: `TR-${String(i + 1).padStart(6, "0")}`,
      voterId: voterIds[t.vi],
      fromConstituencyId: t.from,
      toConstituencyId: t.to,
      transferDate: t.date,
      reason: t.reason,
      status: t.status,
      decidedBy: t.status === "Approved" ? admin.id : null,
      decidedAt: t.status === "Approved" ? new Date(`${t.date}T10:00:00Z`) : null,
      createdBy: admin.id,
    });
  }

  /* ── Default settings ── */
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(appSettings).values({ key, value: String(value) }).onConflictDoNothing();
  }

  await logAudit({
    userId: admin.id,
    username: "system",
    action: "SYSTEM_SEED",
    entity: "system",
    details: { voters: seeds.length, constituencies: constSpecs.length, roles: roleSpecs.length, users: 1 },
  });
}
