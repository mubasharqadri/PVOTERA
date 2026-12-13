import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { apiAuth } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/settings";
import { nadraMode } from "@/lib/nadra";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await apiAuth("settings", "view");
  if (auth instanceof NextResponse) return auth;
  const settings = await getSettings();
  return NextResponse.json({ ok: true, settings, nadraMode: nadraMode(), version: "1.1.0" });
}

export async function PUT(req: NextRequest) {
  const auth = await apiAuth("settings", "edit");
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Invalid body." }, { status: 400 });
  const orgName = String(body.orgName ?? "").trim().slice(0, 120);
  if (!orgName) return NextResponse.json({ ok: false, error: "Organization name is required." }, { status: 422 });
  const cnicWarnDays = Number(body.cnicWarnDays);
  if (!Number.isInteger(cnicWarnDays) || cnicWarnDays < 1 || cnicWarnDays > 365)
    return NextResponse.json({ ok: false, error: "CNIC warning window must be 1–365 days." }, { status: 422 });
  const sessionHours = Number(body.sessionHours);
  if (!Number.isInteger(sessionHours) || sessionHours < 1 || sessionHours > 72)
    return NextResponse.json({ ok: false, error: "Session length must be 1–72 hours." }, { status: 422 });
  const defaultLanguage: "en" | "ur" = body.defaultLanguage === "ur" ? "ur" : "en";
  const before = await getSettings();
  const values = {
    orgName,
    orgAddress: String(body.orgAddress ?? "").trim().slice(0, 200),
    reportFooter: String(body.reportFooter ?? "").trim().slice(0, 160),
    cnicWarnDays,
    sessionHours,
    defaultLanguage,
  };
  await saveSettings(values);
  await logAudit({ userId: auth.user.userId, username: auth.user.username, action: "SETTINGS_UPDATE", entity: "settings", details: { before, after: values } });
  return NextResponse.json({ ok: true });
}
