/**
 * Central menu registry — the single source of truth for navigation AND
 * role permissions. Every form and every report is a separately permissioned
 * menu, so roles can grant/revoke View / Add / Update / Delete / Print /
 * Export / Import at each individual level. Bilingual labels (EN/UR).
 */
export const FLAGS = ["view", "add", "edit", "delete", "print", "export", "import"] as const;
export type Flag = (typeof FLAGS)[number];
export type PermFlags = Record<Flag, boolean>;
export type PermMap = Record<string, PermFlags>;

export const FLAG_LABELS: Record<Flag, string> = {
  view: "View",
  add: "Add",
  edit: "Update",
  delete: "Delete",
  print: "Print",
  export: "Export",
  import: "Import",
};

export const MENU_GROUPS = [
  "Overview",
  "Registry",
  "Reports",
  "Data Exchange",
  "Administration",
  "Help",
] as const;
export type MenuGroup = (typeof MENU_GROUPS)[number];

export const GROUP_KEYS: Record<MenuGroup, string> = {
  Overview: "g.overview",
  Registry: "g.registry",
  Reports: "g.reports",
  "Data Exchange": "g.data",
  Administration: "g.admin",
  Help: "g.help",
};

export interface MenuItem {
  key: string;
  label: string;
  labelUr: string;
  href: string;
  group: MenuGroup;
  icon: string;
  flags: Flag[];
  desc: string;
}

export const MENUS: MenuItem[] = [
  { key: "dashboard", label: "Dashboard", labelUr: "ڈیش بورڈ", href: "/dashboard", group: "Overview", icon: "dashboard", flags: ["view"], desc: "Live registry statistics, alerts and activity." },

  { key: "voters", label: "Voter Registry", labelUr: "ووٹر رجسٹری", href: "/voters", group: "Registry", icon: "voters", flags: ["view", "add", "edit", "delete", "print", "export"], desc: "Complete voter records: CNIC, NADRA, biometrics, family, addresses, status." },
  { key: "transfers", label: "Vote Transfers", labelUr: "ووٹ کی منتقلی", href: "/transfers", group: "Registry", icon: "transfers", flags: ["view", "add", "edit", "delete", "export"], desc: "Constituency-to-constituency vote transfer requests with approval workflow." },
  { key: "constituencies", label: "Constituencies", labelUr: "حلقہ بندیاں", href: "/constituencies", group: "Registry", icon: "constituencies", flags: ["view", "add", "edit", "delete"], desc: "National / Provincial constituency master list." },
  { key: "verification", label: "NADRA Verification", labelUr: "نادرا تصدیق", href: "/verification", group: "Registry", icon: "verification", flags: ["view", "edit"], desc: "CNIC verification queue — live NADRA Verisys when configured, certified offline validation otherwise." },
  { key: "biometrics", label: "Biometric Enrollment", labelUr: "بائیو میٹرک اندراج", href: "/biometrics", group: "Registry", icon: "biometrics", flags: ["view", "edit", "delete"], desc: "Face capture (camera) and thumb impression enrollment & status." },

  { key: "rpt-roll", label: "Voter Roll", labelUr: "ووٹر رول", href: "/reports/roll", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Printable electoral roll by constituency, status and gender." },
  { key: "rpt-family", label: "Family Register", labelUr: "خاندانی رجسٹر", href: "/reports/family", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "CNIC family tree members against each registered voter." },
  { key: "rpt-transfers", label: "Transfer Register", labelUr: "منتقلی رجسٹر", href: "/reports/transfers", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Vote transfer history with decisions and references." },
  { key: "rpt-deceased", label: "Deceased Voters", labelUr: "وفات شدہ ووٹرز", href: "/reports/deceased", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Voters marked deceased, with date and age at death." },
  { key: "rpt-abroad", label: "Overseas Voters", labelUr: "بیرونِ ملک ووٹرز", href: "/reports/abroad", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Voters currently abroad, by country and city." },
  { key: "rpt-disability", label: "Disability Register", labelUr: "معذور ووٹرز رجسٹر", href: "/reports/disability", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Voters with disability (معذوری) — type and details." },
  { key: "rpt-cnic", label: "CNIC Status & Expiry", labelUr: "شناختی کارڈ کی حالت و میعاد", href: "/reports/cnic", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "CNIC issue/expiry, validity state and NADRA verification status." },
  { key: "rpt-summary", label: "Constituency Summary", labelUr: "حلقہ وار خلاصہ", href: "/reports/summary", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Statistical roll-up per constituency: gender, status, biometrics." },
  { key: "rpt-audit", label: "Audit Trail Report", labelUr: "آڈٹ ٹریل رپورٹ", href: "/reports/audit", group: "Reports", icon: "report", flags: ["view", "print", "export"], desc: "Printable security & activity audit report." },

  { key: "import-export", label: "Excel Import / Export", labelUr: "ایکسل درآمد / برآمد", href: "/import-export", group: "Data Exchange", icon: "excel", flags: ["view", "import", "export"], desc: "Bulk upload with validation preview, downloadable template, full Excel & CSV exports." },

  { key: "users", label: "Users", labelUr: "صارفین", href: "/users", group: "Administration", icon: "users", flags: ["view", "add", "edit", "delete"], desc: "Operator accounts, roles and activation." },
  { key: "roles", label: "Roles & Permissions", labelUr: "کردار و اجازتیں", href: "/roles", group: "Administration", icon: "roles", flags: ["view", "add", "edit", "delete"], desc: "Per-menu permission matrix for every form and report." },
  { key: "audit", label: "Audit Trail", labelUr: "آڈٹ ٹریل", href: "/audit", group: "Administration", icon: "audit", flags: ["view", "print", "export"], desc: "Every security-relevant action with before/after change details." },
  { key: "settings", label: "Settings & Backup", labelUr: "ترتیبات و بیک اپ", href: "/settings", group: "Administration", icon: "settings", flags: ["view", "edit", "export"], desc: "Organization identity on reports, default language, CNIC alert window, session policy, JSON backup." },

  { key: "docs", label: "Documentation", labelUr: "دستاویزات", href: "/docs", group: "Help", icon: "docs", flags: ["view"], desc: "Installation (Web/Windows/Linux), technical docs, options & reports manual." },
];

export function menuLabel(key: string, lang: "en" | "ur"): string {
  const m = MENUS.find((x) => x.key === key);
  if (!m) return key;
  return lang === "ur" ? m.labelUr : m.label;
}

export function emptyFlags(): PermFlags {
  return { view: false, add: false, edit: false, delete: false, print: false, export: false, import: false };
}

export function fullPerms(): PermMap {
  const map: PermMap = {};
  for (const m of MENUS) {
    const f = emptyFlags();
    for (const flag of m.flags) f[flag] = true;
    map[m.key] = f;
  }
  return map;
}

export function hasPerm(perms: PermMap, key: string, flag: Flag): boolean {
  return Boolean(perms[key]?.[flag]);
}

export function firstAllowedHref(perms: PermMap): string {
  for (const m of MENUS) {
    if (m.key !== "dashboard" && hasPerm(perms, m.key, "view")) return m.href;
  }
  return "/account";
}
