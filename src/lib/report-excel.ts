import writeXlsxFile, { type Cell } from "write-excel-file/node";
import type { ReportPayload, ReportLabels } from "@/lib/types";

const HEAD_BG = "#0B2B22";
const BORDER = "#D7E2DC";

interface TxtStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: "bold";
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  borderStyle?: "thin";
  align?: "left" | "center" | "right";
  wrap?: boolean;
}

export function txt(value: string, extra: TxtStyle = {}): Cell {
  return { value, type: String, fontFamily: "Calibri", fontSize: 10, ...extra };
}

export function head(value: string): Cell {
  return txt(value, { fontWeight: "bold", backgroundColor: HEAD_BG, textColor: "#FFFFFF" });
}

export function metaRows(orgName: string, title: string, printedBy: string, printTime: string, subtitle: string, labels?: ReportLabels): Cell[][] {
  const byLabel = labels?.printedBy ?? "Printed by";
  const timeLabel = labels?.printTime ?? "Print time";
  return [
    [txt(orgName, { fontWeight: "bold", fontSize: 13 })],
    [txt(title, { fontWeight: "bold", fontSize: 12 })],
    [txt(`${byLabel}: ${printedBy}    ${timeLabel}: ${printTime}`)],
    [txt(subtitle)],
    [txt("")],
  ];
}

export async function xlsxBuffer(
  data: Cell[][],
  options: { columns?: { width: number }[]; stickyRowsCount?: number; landscape?: boolean; sheet?: string; rtl?: boolean },
): Promise<Buffer> {
  const result = writeXlsxFile(data, {
    sheet: options.sheet,
    columns: options.columns,
    stickyRowsCount: options.stickyRowsCount,
    orientation: options.landscape ? "landscape" : undefined,
    rightToLeft: options.rtl ? true : undefined,
  });
  return Buffer.from(await result.toArrayBuffer());
}

export async function buildReportXlsx(payload: ReportPayload): Promise<Buffer> {
  const rtl = payload.lang === "ur";
  const meta = metaRows(payload.orgName, payload.title, payload.printedBy, payload.printTime, payload.subtitle, payload.labels);

  if (payload.profile) {
    const p = payload.profile;
    const data: Cell[][] = [...meta];
    for (const section of p.sections) {
      data.push([txt(section.title, { fontWeight: "bold", backgroundColor: "#EEF7F2" })]);
      for (const [label, value] of section.fields) {
        data.push([
          txt(label, { fontWeight: "bold", borderColor: BORDER, borderStyle: "thin" }),
          txt(value, { wrap: true, borderColor: BORDER, borderStyle: "thin" }),
        ]);
      }
      data.push([txt("")]);
    }
    if (p.familyRows.length) {
      data.push([txt(rtl ? "خاندانی ارکان (شناختی کارڈ)" : "CNIC FAMILY MEMBERS", { fontWeight: "bold", backgroundColor: "#EEF7F2" })]);
      data.push(p.familyHeader.map((h) => head(h)));
      for (const row of p.familyRows) {
        data.push(row.map((v) => txt(v, { borderColor: BORDER, borderStyle: "thin" })));
      }
    }
    return xlsxBuffer(data, {
      sheet: rtl ? "ووٹر پروفائل" : "Voter Profile",
      columns: [{ width: 28 }, { width: 60 }, { width: 18 }, { width: 14 }, { width: 12 }, { width: 18 }],
      stickyRowsCount: 5,
      rtl,
    });
  }

  const data: Cell[][] = [
    ...meta,
    payload.columns.map((c) => head(c.label)),
    ...payload.rows.map((row) =>
      row.map((v, i) =>
        txt(v, { align: payload.columns[i]?.align ?? "left", borderColor: BORDER, borderStyle: "thin" }),
      ),
    ),
    [txt("")],
    [txt(`${payload.labels.totalRecords}: ${payload.total}${payload.truncated ? ` ${payload.labels.truncated}` : ""}`, { fontWeight: "bold" })],
  ];

  return xlsxBuffer(data, {
    sheet: payload.title.slice(0, 31),
    columns: payload.columns.map((c) => ({ width: Math.max(10, Math.round(c.w * 1.7)) })),
    stickyRowsCount: 6,
    landscape: payload.orientation === "landscape",
    rtl,
  });
}
