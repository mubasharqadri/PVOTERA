import PDFDocument from "pdfkit";
import path from "node:path";
import type { ReportPayload, Orientation } from "@/lib/types";

const GREEN = "#0b2b22";
const GOLD = "#c9a227";
const INK = "#1f2937";
const GRAY = "#6b7280";
const ZEBRA = "#f3f7f5";
const GRID = "#d8dee5";

/**
 * Bilingual PDF renderer. Urdu text is rendered with the bundled Noto Naskh
 * Arabic font (pdfkit performs Arabic shaping + bidirectional reordering);
 * Latin text uses Helvetica. The font also covers Latin, so mixed strings
 * render correctly with a single font.
 */
const URDU_FONT_PATH = path.join(process.cwd(), "public", "fonts", "NotoNaskhArabic.ttf");
const URDU_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function containsUrdu(text: string): boolean {
  return URDU_RE.test(text);
}

/** Keep Latin-1 + Urdu + common punctuation; drop unsupported symbols. */
function sanitize(text: string): string {
  return text
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[^\x20-\x7E\xA0-\xFF\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u2013\u2014\u2022]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function buildReportPdf(payload: ReportPayload, orientation: Orientation): Promise<Buffer> {
  const rtl = payload.lang === "ur";
  const doc = new PDFDocument({
    size: "A4",
    layout: orientation,
    bufferPages: true,
    margins: { top: 36, bottom: 44, left: 36, right: 36 },
    info: {
      Title: `${payload.title} — Paradise VoteRoll`,
      Author: payload.printedBy,
      Creator: "Paradise VoteRoll Report Engine",
      CreationDate: new Date(),
    },
  });
  doc.registerFont("urdu", URDU_FONT_PATH);
  doc.registerFont("urdu-bold", URDU_FONT_PATH); // Naskh regular weight reads well for headings too

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const M = 36;
  const pageW = () => doc.page.width;
  const pageH = () => doc.page.height;
  const usable = () => pageW() - M * 2;
  const bottomLimit = () => pageH() - 50;
  const rowH = rtl ? 19 : 16;
  const headH = rtl ? 21 : 18;
  const rowSize = rtl ? 8.6 : 7.8;
  const headSize = rtl ? 8.4 : 7.6;

  const fontFor = (text: string, bold = false) =>
    containsUrdu(text) ? (bold ? "urdu-bold" : "urdu") : bold ? "Helvetica-Bold" : "Helvetica";

  function drawHeader() {
    const w = usable();
    // In RTL the org block sits right and the print metadata sits left.
    const orgX = rtl ? M + w * 0.45 : M;
    const metaX = rtl ? M : M + w * 0.55;
    const orgAlign = rtl ? "right" : "left";
    const metaAlign = rtl ? "left" : "right";

    doc.font(fontFor(payload.orgName, true)).fontSize(12).fillColor(GREEN);
    doc.text(sanitize(payload.orgName), orgX, 34, { width: w * 0.55, align: orgAlign, lineBreak: false });
    doc.font(fontFor(payload.orgAddress)).fontSize(7.5).fillColor(GRAY);
    doc.text(sanitize(payload.orgAddress), orgX, 48, { width: w * 0.55, align: orgAlign, lineBreak: false });

    const byLine = `${payload.labels.printedBy}: ${payload.printedBy}`;
    const timeLine = `${payload.labels.printTime}: ${payload.printTime}`;
    doc.font(fontFor(byLine)).fontSize(7.5).fillColor(GRAY);
    doc.text(sanitize(byLine), metaX, 34, { width: w * 0.45, align: metaAlign, lineBreak: false });
    doc.font(fontFor(timeLine)).fontSize(7.5);
    doc.text(sanitize(timeLine), metaX, 45, { width: w * 0.45, align: metaAlign, lineBreak: false });

    doc.font(fontFor(payload.title, true)).fontSize(rtl ? 15 : 14).fillColor(GREEN);
    doc.text(sanitize(payload.title), M, 62, { width: w, align: "center", lineBreak: false });
    doc.font(fontFor(payload.subtitle)).fontSize(rtl ? 8.5 : 8).fillColor(GRAY);
    doc.text(sanitize(payload.subtitle), M, rtl ? 80 : 79, { width: w, align: "center", lineBreak: false });
    doc.moveTo(M, 92).lineTo(pageW() - M, 92).lineWidth(1.2).strokeColor(GOLD).stroke();
  }

  function ellipsize(text: string, width: number, size: number, bold = false): string {
    const t = sanitize(text);
    doc.font(fontFor(t, bold)).fontSize(size);
    if (doc.widthOfString(t) <= width) return t;
    let s = t;
    while (s.length > 1 && doc.widthOfString(`${s}…`) > width) s = s.slice(0, -1);
    return `${s}…`;
  }

  drawHeader();

  if (payload.profile) {
    drawProfile();
  } else {
    drawTable();
  }

  function drawTable() {
    const cols = payload.columns;
    const totalW = cols.reduce((s, c) => s + c.w, 0);
    // Mirror column order in RTL so the first column reads right-most.
    const ordered = rtl ? [...cols].reverse() : cols;
    const widths = ordered.map((c) => (c.w / totalW) * usable());
    let y = 100;

    const tableHead = () => {
      doc.rect(M, y, usable(), headH).fill(GREEN);
      let x = M;
      ordered.forEach((c, i) => {
        doc.font(fontFor(c.label, true)).fontSize(headSize).fillColor("#ffffff");
        doc.text(ellipsize(c.label, widths[i] - 8, headSize, true), x + 4, y + (rtl ? 6 : 5), {
          width: widths[i] - 8,
          align: rtl ? "right" : "left",
          lineBreak: false,
        });
        x += widths[i];
      });
      y += headH;
    };
    tableHead();

    payload.rows.forEach((row, ri) => {
      if (y + rowH > bottomLimit()) {
        doc.addPage();
        drawHeader();
        y = 100;
        tableHead();
      }
      if (ri % 2 === 1) doc.rect(M, y, usable(), rowH).fill(ZEBRA);
      const cells = rtl ? [...row].reverse() : row;
      let x = M;
      cells.forEach((cell, i) => {
        const col = ordered[i];
        const baseAlign = col?.align ?? "left";
        const align = rtl ? (baseAlign === "left" ? "right" : baseAlign === "right" ? "left" : "center") : baseAlign;
        const text = ellipsize(cell ?? "", widths[i] - 8, rowSize);
        doc.font(fontFor(text)).fontSize(rowSize).fillColor(INK);
        doc.text(text, x + 4, y + (rtl ? 5.5 : 4.5), { width: widths[i] - 8, align, lineBreak: false });
        x += widths[i];
      });
      doc.moveTo(M, y + rowH).lineTo(M + usable(), y + rowH).lineWidth(0.4).strokeColor(GRID).stroke();
      y += rowH;
    });

    if (y + 20 > bottomLimit()) {
      doc.addPage();
      drawHeader();
      y = 100;
    }
    const totalLine = `${payload.labels.totalRecords}: ${payload.total}${payload.truncated ? ` ${payload.labels.truncated}` : ""}`;
    doc.font(fontFor(totalLine, true)).fontSize(rtl ? 8.5 : 8).fillColor(GREEN);
    doc.text(sanitize(totalLine), M, y + 8, { width: usable(), align: rtl ? "right" : "left", lineBreak: false });
  }

  function drawProfile() {
    const p = payload.profile!;
    let y = 102;
    const w = usable();

    if (p.photo && p.photo.startsWith("data:image/")) {
      try {
        const buf = Buffer.from(p.photo.split(",")[1], "base64");
        const px = rtl ? M : pageW() - M - 92;
        doc.image(buf, px, y, { fit: [92, 108] });
        doc.rect(px, y, 92, 108).lineWidth(0.8).strokeColor(GRID).stroke();
      } catch {
        /* invalid image payload — skip photo */
      }
    }

    const ensure = (h: number) => {
      if (y + h > bottomLimit()) {
        doc.addPage();
        drawHeader();
        y = 102;
      }
    };

    const colW = (w - 110) / 2;
    for (const section of p.sections) {
      ensure(26);
      doc.font(fontFor(section.title, true)).fontSize(rtl ? 10 : 9.5).fillColor(GREEN);
      doc.text(sanitize(section.title), M, y, { width: w, align: rtl ? "right" : "left", lineBreak: false });
      doc.moveTo(M, y + 12).lineTo(M + w, y + 12).lineWidth(0.6).strokeColor(GOLD).stroke();
      y += 18;
      const fields = section.fields;
      for (let i = 0; i < fields.length; i += 2) {
        const pair = [fields[i], fields[i + 1]].filter(Boolean) as [string, string][];
        let rowHeight = 0;
        const cells = pair.map(([label, value], j) => {
          const x = rtl ? M + w - colW - j * (colW + 12) : M + j * (colW + 12);
          const labelW = colW * 0.4;
          const valueW = colW * 0.6 - 4;
          const v = sanitize(value || "—");
          doc.font(fontFor(v)).fontSize(rtl ? 8.5 : 8);
          const vh = doc.heightOfString(v, { width: valueW });
          rowHeight = Math.max(rowHeight, vh + 5, rtl ? 15 : 13);
          return { x, label, value: v, labelW, valueW };
        });
        ensure(rowHeight);
        for (const c of cells) {
          const labelX = rtl ? c.x + c.valueW + 4 : c.x;
          const valueX = rtl ? c.x : c.x + c.labelW;
          doc.font(fontFor(c.label, true)).fontSize(rtl ? 8 : 7.4).fillColor(GRAY);
          doc.text(sanitize(c.label), labelX, y, { width: c.labelW, align: rtl ? "right" : "left", lineBreak: false });
          doc.font(fontFor(c.value)).fontSize(rtl ? 8.5 : 8).fillColor(INK);
          doc.text(c.value, valueX, y, { width: c.valueW, align: rtl ? "right" : "left" });
        }
        y += rowHeight;
      }
      y += 8;
    }

    if (p.familyRows.length) {
      ensure(40);
      const famTitle = p.familyHeader.length ? (rtl ? "خاندانی ارکان (شناختی کارڈ)" : "CNIC FAMILY MEMBERS") : "FAMILY";
      doc.font(fontFor(famTitle, true)).fontSize(rtl ? 10 : 9.5).fillColor(GREEN);
      doc.text(famTitle, M, y, { width: w, align: rtl ? "right" : "left", lineBreak: false });
      doc.moveTo(M, y + 12).lineTo(M + w, y + 12).lineWidth(0.6).strokeColor(GOLD).stroke();
      y += 18;
      const weights = [0.26, 0.22, 0.14, 0.12, 0.1, 0.16];
      const orderedWeights = rtl ? [...weights].reverse() : weights;
      const fw = orderedWeights.map((f) => f * w);
      const headers = rtl ? [...p.familyHeader].reverse() : p.familyHeader;
      doc.rect(M, y, w, rtl ? 17 : 15).fill(GREEN);
      let x = M;
      headers.forEach((h, i) => {
        doc.font(fontFor(h, true)).fontSize(rtl ? 7.8 : 7.2).fillColor("#ffffff");
        doc.text(ellipsize(h, fw[i] - 6, rtl ? 7.8 : 7.2, true), x + 3, y + 4, { width: fw[i] - 6, align: rtl ? "right" : "left", lineBreak: false });
        x += fw[i];
      });
      y += rtl ? 17 : 15;
      p.familyRows.forEach((row, ri) => {
        const rh = rtl ? 16 : 14;
        ensure(rh);
        if (ri % 2 === 1) doc.rect(M, y, w, rh).fill(ZEBRA);
        const cells = rtl ? [...row].reverse() : row;
        let fx = M;
        cells.forEach((cell, i) => {
          const text = ellipsize(cell, fw[i] - 6, rtl ? 8 : 7.4);
          doc.font(fontFor(text)).fontSize(rtl ? 8 : 7.4).fillColor(INK);
          doc.text(text, fx + 3, y + 3.5, { width: fw[i] - 6, align: rtl ? "right" : "left", lineBreak: false });
          fx += fw[i];
        });
        y += rh;
      });
    }
  }

  /* Footers with total page count (buffered pages). */
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - 30;
    const w = doc.page.width - M * 2;
    const noteX = rtl ? M + w * 0.6 : M;
    const brandX = rtl ? M : M + w * 0.6;
    const noteAlign = rtl ? "right" : "left";
    const brandAlign = rtl ? "left" : "right";
    doc.font(fontFor(payload.footerNote)).fontSize(rtl ? 7.5 : 7).fillColor(GRAY);
    doc.text(sanitize(payload.footerNote), noteX, fy, { width: w * 0.4, align: noteAlign, lineBreak: false });
    const pageLine = `${payload.labels.page} ${i + 1} ${payload.labels.of} ${range.count}`;
    doc.font(fontFor(pageLine, true)).fontSize(rtl ? 8.5 : 8).fillColor(GREEN);
    doc.text(pageLine, M, fy - 1, { width: w, align: "center", lineBreak: false });
    doc.font("Helvetica").fontSize(7).fillColor(GRAY);
    doc.text("Paradise VoteRoll", brandX, fy, { width: w * 0.4, align: brandAlign, lineBreak: false });
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();
  return done;
}
