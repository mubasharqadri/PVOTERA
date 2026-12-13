import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { apiAuth } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import { buildReport, REPORT_DEFS, type ReportFilters } from "@/lib/reports";
import { buildReportPdf } from "@/lib/report-pdf";
import { buildReportXlsx } from "@/lib/report-excel";
import { buildReportCsv } from "@/lib/report-csv";
import { logAudit } from "@/lib/audit";
import type { Orientation } from "@/lib/types";
import type { Lang } from "@/lib/i18n";

export async function GET(req: NextRequest, ctx: { params: Promise<{ type: string }> }) {
  const { type } = await ctx.params;
  const def = REPORT_DEFS[type];
  if (!def) return NextResponse.json({ ok: false, error: "Unknown report type." }, { status: 404 });

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") ?? "json";
  if (!["json", "pdf", "xlsx", "csv"].includes(format)) {
    return NextResponse.json({ ok: false, error: "Format must be json, pdf, xlsx or csv." }, { status: 422 });
  }
  const flag = format === "pdf" ? "print" : format === "json" ? "view" : "export";
  const auth = await apiAuth(def.menuKey, flag);
  if (auth instanceof NextResponse) return auth;

  const orientationParam = sp.get("orientation");
  const orientation: Orientation | undefined =
    orientationParam === "portrait" || orientationParam === "landscape" ? orientationParam : undefined;
  const langParam = sp.get("lang");
  const lang: Lang = langParam === "ur" || langParam === "en" ? langParam : await getLang();

  const filters: ReportFilters = {};
  for (const [k, v] of sp.entries()) {
    if (!["format", "orientation", "lang"].includes(k) && v) filters[k] = v;
  }

  const payload = await buildReport(type, filters, auth.user, orientation, lang);
  if (!payload) return NextResponse.json({ ok: false, error: "Nothing to report — record not found." }, { status: 404 });

  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: format === "pdf" ? "PRINT" : format === "json" ? "REPORT_VIEW" : "EXPORT",
    entity: "report",
    entityId: type,
    details: { format, lang, orientation: payload.orientation, records: payload.total, filters },
  });

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  if (format === "pdf") {
    const buffer = await buildReportPdf(payload, payload.orientation);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="voteroll-${type}-${lang}-${stamp}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (format === "xlsx") {
    const buffer = await buildReportXlsx(payload);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="voteroll-${type}-${lang}-${stamp}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (format === "csv") {
    const csv = buildReportCsv(payload);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="voteroll-${type}-${lang}-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return NextResponse.json({ ok: true, payload });
}
