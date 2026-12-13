import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { apiAuth } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import { parseVoterFilters } from "@/lib/voters";
import { exportVotersWorkbook, exportVotersCsv, templateWorkbook, transfersWorkbook, transfersCsv } from "@/lib/excel";
import type { Lang } from "@/lib/i18n";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CSV_TYPE = "text/csv; charset=utf-8";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const dataset = sp.get("dataset") ?? "voters";
  const format = sp.get("format") === "csv" ? "csv" : "xlsx";
  const langParam = sp.get("lang");
  const lang: Lang = langParam === "ur" || langParam === "en" ? langParam : await getLang();
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  if (dataset === "template") {
    const auth = await apiAuth("import-export", "view");
    if (auth instanceof NextResponse) return auth;
    if (format === "csv") {
      return NextResponse.json({ ok: false, error: "The import template is provided in Excel (.xlsx) format." }, { status: 422 });
    }
    const buffer = await templateWorkbook(lang);
    return new NextResponse(new Uint8Array(buffer), {
      headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="voteroll-import-template-${lang}.xlsx"` },
    });
  }

  if (dataset === "transfers") {
    const auth = await apiAuth("transfers", "export");
    if (auth instanceof NextResponse) return auth;
    if (format === "csv") {
      const csv = await transfersCsv(auth.user, lang);
      return new NextResponse(csv, {
        headers: { "Content-Type": CSV_TYPE, "Content-Disposition": `attachment; filename="voteroll-transfers-${lang}-${stamp}.csv"` },
      });
    }
    const buffer = await transfersWorkbook(auth.user, lang);
    return new NextResponse(new Uint8Array(buffer), {
      headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="voteroll-transfers-${lang}-${stamp}.xlsx"` },
    });
  }

  const auth = await apiAuth("voters", "export");
  if (auth instanceof NextResponse) return auth;
  const filters = parseVoterFilters(sp);
  if (format === "csv") {
    const { csv } = await exportVotersCsv(filters, auth.user, lang);
    return new NextResponse(csv, {
      headers: { "Content-Type": CSV_TYPE, "Content-Disposition": `attachment; filename="voteroll-voters-${lang}-${stamp}.csv"` },
    });
  }
  const { buffer } = await exportVotersWorkbook(filters, auth.user, lang);
  return new NextResponse(new Uint8Array(buffer), {
    headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="voteroll-voters-${lang}-${stamp}.xlsx"` },
  });
}
