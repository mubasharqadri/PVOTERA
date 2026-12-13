"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Printer, FileSpreadsheet, FileText, RefreshCw, Search, Languages } from "lucide-react";
import { Button, Input, Select, PageHeader, Spinner, EmptyState, ErrorNote, Badge, cn } from "@/components/ui";
import { useI18n } from "@/components/lang";
import { langDir, type Lang } from "@/lib/i18n";
import type { Constituency, ReportMeta, ReportPayload, Orientation } from "@/lib/types";

const AUDIT_ACTIONS = ["LOGIN", "LOGIN_FAILED", "LOGOUT", "CREATE", "UPDATE", "DELETE", "STATUS_CHANGE", "VERIFY", "BIOMETRIC_ENROLL", "BIOMETRIC_CLEAR", "TRANSFER_CREATE", "TRANSFER_APPROVE", "TRANSFER_REJECT", "TRANSFER_DELETE", "IMPORT", "IMPORT_VALIDATE", "EXPORT", "PRINT", "REPORT_VIEW", "USER_CREATE", "USER_UPDATE", "USER_DELETE", "ROLE_CREATE", "ROLE_UPDATE", "ROLE_DELETE", "SETTINGS_UPDATE", "PASSWORD_CHANGE", "BACKUP", "SYSTEM_SEED"];

type Filters = Record<string, string>;

export default function ReportViewer({ meta, constituencies, canPrint, canExport }: { meta: ReportMeta; constituencies: Constituency[]; canPrint: boolean; canExport: boolean }) {
  const { lang: uiLang, t } = useI18n();
  // Per-report language override — defaults to the interface language.
  const [reportLang, setReportLang] = useState<Lang>(uiLang);
  const [filters, setFilters] = useState<Filters>({});
  const [orientation, setOrientation] = useState<Orientation>(meta.orientation);
  const [payload, setPayload] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const queryString = useCallback(() => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) sp.set(k, v);
    sp.set("orientation", orientation);
    sp.set("lang", reportLang);
    return sp;
  }, [filters, orientation, reportLang]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/${meta.type}?format=json&${queryString().toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setPayload(data.payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [meta.type, queryString, t]);

  useEffect(() => {
    const timer = setTimeout(load, filters.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, filters.search]);

  const setFilter = (k: string, v: string) => setFilters((f) => ({ ...f, [k]: v }));

  const outputUrl = (format: "pdf" | "xlsx" | "csv") => `/api/reports/${meta.type}?format=${format}&${queryString().toString()}`;

  const rtl = reportLang === "ur";
  const rowsPerPage = rtl ? (orientation === "portrait" ? 26 : 17) : orientation === "portrait" ? 32 : 20;
  const sheets = useMemo(() => {
    if (!payload || payload.profile) return [];
    const out: string[][][] = [];
    for (let i = 0; i < payload.rows.length; i += rowsPerPage) out.push(payload.rows.slice(i, i + rowsPerPage));
    return out.length ? out : [[]];
  }, [payload, rowsPerPage]);

  const totalW = payload?.columns.reduce((s, c) => s + c.w, 0) ?? 1;
  const sheetW = orientation === "portrait" ? 794 : 1122;
  const sheetH = orientation === "portrait" ? 1123 : 794;
  const dir = langDir(reportLang);

  const SheetHeader = ({ p }: { p: ReportPayload }) => (
    <div dir={dir}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[15px] font-extrabold text-brand-900">{p.orgName}</div>
          <div className="text-[9px] text-slate-500">{p.orgAddress}</div>
        </div>
        <div className={cn("text-[9px] leading-4 text-slate-500", dir === "rtl" ? "text-left" : "text-right")}>
          <div>{p.labels.printedBy}: <b className="text-slate-700">{p.printedBy}</b></div>
          <div>{p.labels.printTime}: <b className="text-slate-700">{p.printTime}</b></div>
        </div>
      </div>
      <div className="mt-2 text-center text-[17px] font-extrabold text-brand-900">{p.title}</div>
      <div className="text-center text-[10px] text-slate-500">{p.subtitle}</div>
      <div className="mt-2 border-t-2 border-gold-500" />
    </div>
  );

  const SheetFooter = ({ p, page, pages }: { p: ReportPayload; page: number; pages: number }) => (
    <div dir={dir} className="absolute inset-x-9 bottom-6 flex items-center justify-between text-[9px] text-slate-500">
      <span>{p.footerNote}</span>
      <span className="text-[11px] font-bold text-brand-900">{p.labels.page} {page} {p.labels.of} {pages}</span>
      <span>Paradise VoteRoll</span>
    </div>
  );

  return (
    <div>
      <PageHeader
        title={uiLang === "ur" ? meta.titleUr : meta.title}
        subtitle={uiLang === "ur" ? meta.descUr : meta.desc}
        actions={
          <>
            <button
              onClick={() => setReportLang(reportLang === "en" ? "ur" : "en")}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-brand-400"
              title={t("c.language")}
            >
              <Languages className="h-4 w-4 text-gold-500" />
              {reportLang === "en" ? "اردو" : "English"}
            </button>
            <div className="flex overflow-hidden rounded-lg border border-slate-300">
              {(["portrait", "landscape"] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setOrientation(o)}
                  className={cn("px-3 py-1.5 text-xs font-semibold", orientation === o ? "bg-brand-700 text-white" : "bg-white text-slate-600 hover:bg-slate-50")}
                >
                  {t(o === "portrait" ? "c.portrait" : "c.landscape")}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /> {t("c.refresh")}</Button>
            {canExport && (
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = outputUrl("csv"); }}>
                <FileText className="h-4 w-4" /> {t("c.csv")}
              </Button>
            )}
            {canExport && (
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = outputUrl("xlsx"); }}>
                <FileSpreadsheet className="h-4 w-4" /> {t("c.excel")}
              </Button>
            )}
            {canPrint && (
              <Button variant="gold" size="sm" onClick={() => window.open(outputUrl("pdf"), "_blank")}>
                <Printer className="h-4 w-4" /> {t("c.printPdf")}
              </Button>
            )}
          </>
        }
      />

      {meta.filters.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          {meta.filters.includes("search") && (
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input className="ps-8" placeholder={t("r.searchPh")} value={filters.search ?? ""} onChange={(e) => setFilter("search", e.target.value)} />
            </div>
          )}
          {meta.filters.includes("constituency") && (
            <Select className="w-auto" value={filters.constituencyId ?? ""} onChange={(e) => setFilter("constituencyId", e.target.value)} aria-label={t("c.constituency")}>
              <option value="">{t("vr.allConst")}</option>
              {constituencies.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </Select>
          )}
          {meta.filters.includes("status") && (
            <Select className="w-auto" value={filters.status ?? ""} onChange={(e) => setFilter("status", e.target.value)} aria-label={t("c.status")}>
              <option value="">{t("vr.anyStatus")}</option>
              {(meta.type === "transfers" ? (["Pending", "Approved", "Rejected"] as const) : (["Active", "Deceased"] as const)).map((s) => (
                <option key={s} value={s}>{t(`c.${s.toLowerCase()}`)}</option>
              ))}
            </Select>
          )}
          {meta.filters.includes("gender") && (
            <Select className="w-auto" value={filters.gender ?? ""} onChange={(e) => setFilter("gender", e.target.value)} aria-label={t("c.gender")}>
              <option value="">{t("vr.anyGender")}</option>
              <option value="Male">{t("c.male")}</option>
              <option value="Female">{t("c.female")}</option>
              <option value="Other">{t("c.other")}</option>
            </Select>
          )}
          {meta.filters.includes("nadra") && (
            <Select className="w-auto" value={filters.nadra ?? ""} onChange={(e) => setFilter("nadra", e.target.value)} aria-label={t("v.nadraStatus")}>
              <option value="">{t("vr.anyNadra")}</option>
              <option value="Unverified">{t("v.unverified")}</option>
              <option value="Format Verified">{t("v.formatVerified")}</option>
              <option value="Verified">{t("v.verified")}</option>
              <option value="Mismatch">{t("v.mismatch")}</option>
            </Select>
          )}
          {meta.filters.includes("expiry") && (
            <Select className="w-auto" value={filters.expiry ?? ""} onChange={(e) => setFilter("expiry", e.target.value)} aria-label={t("v.validity")}>
              <option value="">{t("r.anyValidity")}</option>
              <option value="Valid">{t("v.valid")}</option>
              <option value="Expiring Soon">{t("v.expiringSoon")}</option>
              <option value="Expired">{t("v.expired")}</option>
              <option value="Unknown">{t("v.unknown")}</option>
            </Select>
          )}
          {meta.filters.includes("action") && (
            <Select className="w-auto" value={filters.action ?? ""} onChange={(e) => setFilter("action", e.target.value)} aria-label={t("c.action")}>
              <option value="">{t("r.anyAction")}</option>
              {AUDIT_ACTIONS.map((a) => <option key={a}>{a}</option>)}
            </Select>
          )}
          {meta.filters.includes("dates") && (
            <>
              <Input type="date" className="w-auto" value={filters.dateFrom ?? ""} onChange={(e) => setFilter("dateFrom", e.target.value)} aria-label={t("c.from")} />
              <span className="text-xs text-slate-400">{t("r.to")}</span>
              <Input type="date" className="w-auto" value={filters.dateTo ?? ""} onChange={(e) => setFilter("dateTo", e.target.value)} aria-label={t("c.to")} />
            </>
          )}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Badge tone="green">{t("c.screenView")}</Badge>
        <span>{t("r.outputNote", { o: t(orientation === "portrait" ? "c.portrait" : "c.landscape") })}</span>
        {payload && <span className="ms-auto font-semibold text-slate-600">{payload.total.toLocaleString()} {t("c.records")} · {payload.profile ? 1 : sheets.length} {t("c.page")}</span>}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading ? (
        <Spinner label={t("r.composing")} />
      ) : !payload ? null : payload.rows.length === 0 && !payload.profile ? (
        <EmptyState title={t("r.noRecords")} hint={t("r.broaden")} />
      ) : (
        <div className="overflow-x-auto pb-8">
          <div className="mx-auto flex flex-col items-center gap-6" style={{ width: sheetW }}>
            {payload.profile ? (
              <div className="report-sheet relative w-full p-9" style={{ minHeight: sheetH }} dir={dir}>
                <SheetHeader p={payload} />
                <div className="mt-4 space-y-5">
                  {payload.profile.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={payload.profile.photo} alt="" className={cn("h-28 w-24 rounded border border-slate-200 object-cover", dir === "rtl" ? "float-left mr-4" : "float-right ml-4")} />
                  )}
                  {payload.profile.sections.map((s) => (
                    <div key={s.title}>
                      <div className="border-b border-gold-500 pb-0.5 text-[11px] font-extrabold uppercase tracking-wide text-brand-800">{s.title}</div>
                      <div className="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-1">
                        {s.fields.map(([label, value]) => (
                          <div key={label} className="flex gap-2 text-[10.5px]">
                            <span className="w-[38%] shrink-0 font-bold text-slate-500">{label}</span>
                            <span className="text-slate-800" dir="auto">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {payload.profile.familyRows.length > 0 && (
                    <div>
                      <div className="border-b border-gold-500 pb-0.5 text-[11px] font-extrabold uppercase tracking-wide text-brand-800">{t("vr.familyMembers")}</div>
                      <table className="mt-2">
                        <thead><tr>{payload.profile.familyHeader.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                        <tbody>
                          {payload.profile.familyRows.map((r, i) => (
                            <tr key={i}>{r.map((c, j) => <td key={j} dir="auto">{c}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <SheetFooter p={payload} page={1} pages={1} />
              </div>
            ) : (
              sheets.map((sheetRows, i) => (
                <div key={i} className="report-sheet relative w-full p-9" style={{ minHeight: sheetH }} dir={dir}>
                  <SheetHeader p={payload} />
                  <table className="mt-3">
                    <thead>
                      <tr>
                        {payload.columns.map((c) => (
                          <th key={c.key} style={{ width: `${(c.w / totalW) * 100}%`, textAlign: dir === "rtl" ? (c.align === "right" ? "left" : c.align === "center" ? "center" : "right") : (c.align ?? "left") }}>{c.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sheetRows.map((r, ri) => (
                        <tr key={ri}>
                          {r.map((cell, ci) => (
                            <td key={ci} style={{ textAlign: dir === "rtl" ? (payload.columns[ci]?.align === "right" ? "left" : payload.columns[ci]?.align === "center" ? "center" : "right") : (payload.columns[ci]?.align ?? "left") }} title={cell} dir="auto">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {i === sheets.length - 1 && (
                    <div className="mt-3 text-[10px] font-bold text-brand-800">
                      {payload.labels.totalRecords}: {payload.total.toLocaleString()}
                      {payload.truncated && ` ${payload.labels.truncated}`}
                    </div>
                  )}
                  <SheetFooter p={payload} page={i + 1} pages={sheets.length} />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
