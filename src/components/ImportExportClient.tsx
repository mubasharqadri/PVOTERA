"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload, FileSpreadsheet, CheckCircle2, PlayCircle } from "lucide-react";
import { Button, Select, Field, Card, PageHeader, ErrorNote, SuccessNote, Badge, Th, Td, TableWrap } from "@/components/ui";
import { Can, useCan } from "@/components/perm";
import { useI18n } from "@/components/lang";

interface DryRunResult {
  total: number; readyCount: number;
  skipped: { row: number; cnic: string }[];
  errors: { row: number; message: string }[];
  preview: { row: number; fullName: string; cnic: string; gender: string; dob: string; action: string }[];
}
interface CommitResult { total: number; created: number; updated: number; skipped: number; errors: { row: number; message: string }[] }

export default function ImportExportClient() {
  const router = useRouter();
  const { lang, t } = useI18n();
  const canImport = useCan("import-export", "import");
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"skip" | "update">("skip");
  const [busy, setBusy] = useState<"validate" | "commit" | "">("");
  const [error, setError] = useState("");
  const [dry, setDry] = useState<DryRunResult | null>(null);
  const [committed, setCommitted] = useState<CommitResult | null>(null);

  const send = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(dryRun ? "validate" : "commit");
    setError("");
    setCommitted(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/excel/import?mode=${mode}&dryRun=${dryRun ? "1" : "0"}`, { method: "POST", body: form });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "Import failed");
        setDry(null);
        return;
      }
      if (dryRun) setDry(data);
      else {
        setCommitted(data);
        setDry(null);
        router.refresh();
      }
    } catch {
      setError(t("i.uploadFailed"));
    } finally {
      setBusy("");
    }
  };

  const dl = (dataset: string, format: "xlsx" | "csv") => {
    window.location.href = `/api/excel/export?dataset=${dataset}&format=${format}&lang=${lang}`;
  };

  return (
    <div>
      <PageHeader title={t("i.title")} subtitle={t("i.sub")} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("i.downloadLists")}>
          <div className="space-y-3">
            <Can menu="voters" flag="export">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                <div>
                  <div className="text-sm font-bold text-slate-800">{t("i.fullRegistry")}</div>
                  <div className="text-[11px] text-slate-400">{t("i.fullRegistryDesc")}</div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => dl("voters", "xlsx")}><Download className="h-3.5 w-3.5" /> {t("c.excel")}</Button>
                  <Button variant="secondary" size="sm" onClick={() => dl("voters", "csv")}><Download className="h-3.5 w-3.5" /> {t("c.csv")}</Button>
                </div>
              </div>
            </Can>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="text-sm font-bold text-slate-800">{t("i.template")}</div>
                <div className="text-[11px] text-slate-400">{t("i.templateDesc")}</div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => dl("template", "xlsx")}><Download className="h-3.5 w-3.5" /> {t("c.excel")}</Button>
            </div>
            <Can menu="transfers" flag="export">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                <div>
                  <div className="text-sm font-bold text-slate-800">{t("m.transfers")}</div>
                  <div className="text-[11px] text-slate-400">{t("i.transfersDesc")}</div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => dl("transfers", "xlsx")}><Download className="h-3.5 w-3.5" /> {t("c.excel")}</Button>
                  <Button variant="secondary" size="sm" onClick={() => dl("transfers", "csv")}><Download className="h-3.5 w-3.5" /> {t("c.csv")}</Button>
                </div>
              </div>
            </Can>
          </div>
        </Card>

        <Card title={t("i.uploadTitle")}>
          {!canImport ? (
            <p className="text-sm text-slate-500">{t("i.noPerm")}</p>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("i.dupHandling")}>
                  <Select value={mode} onChange={(e) => { setMode(e.target.value as "skip" | "update"); setDry(null); }}>
                    <option value="skip">{t("i.skipSafe")}</option>
                    <option value="update">{t("i.updateExisting")}</option>
                  </Select>
                </Field>
                <Field label={t("i.workbook")}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="block w-full text-sm text-slate-500 file:me-3 file:rounded-lg file:border-0 file:bg-brand-700 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-brand-800"
                    onChange={(e) => { setFile(e.target.files?.[0] ?? null); setDry(null); setCommitted(null); }}
                  />
                </Field>
              </div>
              <ol className="list-decimal space-y-1 ps-5 text-[11px] text-slate-400">
                <li>{t("i.step1")}</li>
                <li>{t("i.step2")}</li>
                <li>{t("i.step3")}</li>
                <li>{t("i.step4")}</li>
              </ol>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => send(true)} disabled={!file || busy !== ""} loading={busy === "validate"}>
                  <CheckCircle2 className="h-4 w-4" /> {t("i.validateDry")}
                </Button>
                <Button variant="gold" onClick={() => send(false)} disabled={!file || !dry || dry.readyCount === 0 || busy !== ""} loading={busy === "commit"}>
                  <PlayCircle className="h-4 w-4" /> {t("i.commitN")} {dry ? `(${dry.readyCount})` : ""}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}

      {committed && (
        <div className="mt-4">
          <SuccessNote>
            {t("i.complete")} — <b>{committed.created}</b> {t("c.created").toLowerCase()}, <b>{committed.updated}</b> {t("c.updated").toLowerCase()}, <b>{committed.skipped}</b> {t("c.skipped").toLowerCase()}, <b>{committed.errors.length}</b> {t("c.errors").toLowerCase()}. {t("i.seeAudit")}
          </SuccessNote>
        </div>
      )}

      {dry && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="blue">{t("i.rowsRead")}: {dry.total}</Badge>
            <Badge tone="green">{t("c.ready")}: {dry.readyCount}</Badge>
            <Badge tone="amber">{t("i.skippedDups")}: {dry.skipped.length}</Badge>
            <Badge tone={dry.errors.length ? "red" : "slate"}>{t("c.errors")}: {dry.errors.length}</Badge>
          </div>
          {dry.preview.length > 0 && (
            <TableWrap>
              <thead className="bg-slate-50"><tr><Th>{t("i.excelRow")}</Th><Th>{t("v.fullName")}</Th><Th>{t("v.cnic")}</Th><Th>{t("c.gender")}</Th><Th>{t("v.dob")}</Th><Th>{t("c.action")}</Th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {dry.preview.map((p) => (
                  <tr key={p.row}>
                    <Td>{p.row}</Td><Td className="font-semibold" dir="auto">{p.fullName}</Td><Td className="font-mono text-xs">{p.cnic}</Td><Td>{p.gender}</Td><Td>{p.dob}</Td>
                    <Td><Badge tone={p.action === "Update" ? "amber" : "green"}>{p.action === "Update" ? t("c.update") : t("c.create")}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          {dry.errors.length > 0 && (
            <Card title={`${t("i.rowErrors")} (${dry.errors.length}) — ${t("i.willNotImport")}`}>
              <ul className="max-h-64 space-y-1 overflow-y-auto text-sm text-rose-700">
                {dry.errors.map((e, i) => <li key={i}><b>{t("c.row")} {e.row}:</b> {e.message}</li>)}
              </ul>
            </Card>
          )}
        </div>
      )}

      <div className="mt-6 flex items-center gap-2 text-[11px] text-slate-400">
        <FileSpreadsheet className="h-4 w-4" />
        <span><Upload className="me-1 inline h-3 w-3" />{t("i.audited")}</span>
      </div>
    </div>
  );
}
