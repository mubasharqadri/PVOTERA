import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { apiAuth } from "@/lib/auth";
import { parseImport, validateImportRows, commitImport } from "@/lib/excel";
import { logAudit } from "@/lib/audit";

const MAX_FILE = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const auth = await apiAuth("import-export", "import");
  if (auth instanceof NextResponse) return auth;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ ok: false, error: "Attach an .xlsx file in the 'file' field." }, { status: 400 });
  }
  if (file.size > MAX_FILE) {
    return NextResponse.json({ ok: false, error: "File exceeds the 5 MB limit — split the list into smaller batches." }, { status: 422 });
  }
  const mode = req.nextUrl.searchParams.get("mode") === "update" ? "update" : "skip";
  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseImport(buffer);
    const { ready, skipped, errors: validationErrors } = await validateImportRows(parsed.valid, mode);
    const errors = [...parsed.errors, ...validationErrors].sort((a, b) => a.row - b.row).slice(0, 200);

    if (dryRun) {
      await logAudit({
        userId: auth.user.userId,
        username: auth.user.username,
        action: "IMPORT_VALIDATE",
        entity: "voters",
        details: { fileName: file.name, mode, total: parsed.total, ready: ready.length, skipped: skipped.length, errors: errors.length },
      });
      return NextResponse.json({
        ok: true,
        dryRun: true,
        total: parsed.total,
        readyCount: ready.length,
        skipped,
        errors,
        preview: ready.slice(0, 10).map((r) => ({
          row: r.row,
          fullName: r.clean.data.fullName,
          cnic: r.clean.data.cnic,
          gender: r.clean.data.gender,
          dob: r.clean.data.dob,
          action: r.existingId ? "Update" : "Create",
        })),
      });
    }

    const { created, updated } = await commitImport(ready, mode, auth.user, file.name);
    return NextResponse.json({
      ok: true,
      dryRun: false,
      total: parsed.total,
      created,
      updated,
      skipped: skipped.length,
      errors,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Import failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 422 });
  }
}
