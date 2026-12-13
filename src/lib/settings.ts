import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { Lang } from "@/lib/i18n";

export interface AppSettings {
  orgName: string;
  orgAddress: string;
  reportFooter: string;
  cnicWarnDays: number;
  sessionHours: number;
  defaultLanguage: Lang;
}

export const DEFAULT_SETTINGS: AppSettings = {
  orgName: "Paradise VoteRoll",
  orgAddress: "Election Operations Office · Constitution Avenue, Islamabad, Pakistan",
  reportFooter: "Confidential — for authorized election use only",
  cnicWarnDays: 60,
  sessionHours: 8,
  defaultLanguage: "en",
};

export async function getSettings(): Promise<AppSettings> {
  try {
    const rows = await db.select().from(appSettings);
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const warn = Number(map.get("cnicWarnDays"));
    const hours = Number(map.get("sessionHours"));
    return {
      orgName: map.get("orgName") || DEFAULT_SETTINGS.orgName,
      orgAddress: map.get("orgAddress") || DEFAULT_SETTINGS.orgAddress,
      reportFooter: map.get("reportFooter") || DEFAULT_SETTINGS.reportFooter,
      cnicWarnDays: Number.isFinite(warn) && warn > 0 ? warn : DEFAULT_SETTINGS.cnicWarnDays,
      sessionHours: Number.isFinite(hours) && hours >= 1 && hours <= 72 ? hours : DEFAULT_SETTINGS.sessionHours,
      defaultLanguage: map.get("defaultLanguage") === "ur" ? "ur" : "en",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(values: Partial<AppSettings>): Promise<void> {
  const entries = Object.entries(values).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    await db
      .insert(appSettings)
      .values({ key, value: String(value), updatedAt: new Date() })
      .onConflictDoUpdate({ target: appSettings.key, set: { value: String(value), updatedAt: new Date() } });
  }
}

export async function getSetting(key: keyof AppSettings): Promise<string> {
  const rows = await db.select().from(appSettings).where(eq(appSettings.key, key));
  return rows[0]?.value ?? String(DEFAULT_SETTINGS[key]);
}
