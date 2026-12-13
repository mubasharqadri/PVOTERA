import type { ReportPayload } from "@/lib/types";

/** RFC-4180 escaping. */
function esc(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * CSV output — clean, machine-readable tabular data with a UTF-8 BOM so
 * Excel opens Urdu correctly. Print metadata (printed by / time / page
 * numbers) lives on the PDF and Screen outputs and in the audit trail;
 * CSV deliberately starts with the header row for data-tool compatibility.
 */
export function buildReportCsv(payload: ReportPayload): string {
  const BOM = "\uFEFF";
  const lines: string[] = [];

  if (payload.profile) {
    const p = payload.profile;
    lines.push(["Section", "Field", "Value"].map(esc).join(","));
    for (const section of p.sections) {
      for (const [label, value] of section.fields) {
        lines.push([section.title, label, value].map(esc).join(","));
      }
    }
    if (p.familyRows.length) {
      lines.push("");
      lines.push(p.familyHeader.map(esc).join(","));
      for (const row of p.familyRows) lines.push(row.map(esc).join(","));
    }
    return BOM + lines.join("\r\n") + "\r\n";
  }

  lines.push(payload.columns.map((c) => c.label).map(esc).join(","));
  for (const row of payload.rows) lines.push(row.map((cell) => esc(cell ?? "")).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** Generic tabular CSV (voter / transfer list exports). */
export function buildCsv(headers: string[], rows: string[][]): string {
  const BOM = "\uFEFF";
  const lines = [headers.map(esc).join(","), ...rows.map((r) => r.map((c) => esc(c ?? "")).join(","))];
  return BOM + lines.join("\r\n") + "\r\n";
}
