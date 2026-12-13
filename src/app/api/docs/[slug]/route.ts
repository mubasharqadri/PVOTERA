import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { apiAuth } from "@/lib/auth";

const DOCS: Record<string, { file: string; title: string }> = {
  installation: { file: "INSTALLATION.md", title: "Installation Guide — Web, Windows & Linux" },
  technical: { file: "TECHNICAL-DOCUMENTATION.md", title: "Technical Documentation" },
  "options-reports": { file: "OPTIONS-AND-REPORTS.md", title: "Options & Reports — User Manual" },
  "security-roadmap": { file: "SECURITY-AND-ROADMAP.md", title: "Security Model & Future Roadmap" },
};

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const auth = await apiAuth("docs", "view");
  if (auth instanceof NextResponse) return auth;
  const { slug } = await ctx.params;
  const doc = DOCS[slug];
  if (!doc) return NextResponse.json({ ok: false, error: "Unknown document." }, { status: 404 });
  try {
    const markdown = await readFile(path.join(process.cwd(), "docs", doc.file), "utf8");
    return NextResponse.json({ ok: true, slug, title: doc.title, file: doc.file, markdown });
  } catch {
    return NextResponse.json({ ok: false, error: "Document file is missing on the server." }, { status: 500 });
  }
}


