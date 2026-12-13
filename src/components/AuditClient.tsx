"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Printer, FileSpreadsheet, Search } from "lucide-react";
import { Button, Input, Select, Badge, Th, Td, TableWrap, Spinner, EmptyState, Pagination, PageHeader, ErrorNote } from "@/components/ui";
import { Can } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { fmtDateTime } from "@/lib/cnic";
import type { AuditRow } from "@/lib/types";

const ACTION_TONES: Record<string, "green" | "red" | "amber" | "blue" | "slate" | "gold"> = {
  LOGIN: "green", LOGOUT: "slate", LOGIN_FAILED: "red",
  CREATE: "green", UPDATE: "blue", DELETE: "red", STATUS_CHANGE: "amber",
  VERIFY: "green", VERIFY_FAILED: "red", BIOMETRIC_ENROLL: "blue", BIOMETRIC_CLEAR: "amber",
  TRANSFER_CREATE: "blue", TRANSFER_APPROVE: "green", TRANSFER_REJECT: "red", TRANSFER_DELETE: "red",
  IMPORT: "gold", IMPORT_VALIDATE: "slate", EXPORT: "gold", PRINT: "gold", REPORT_VIEW: "slate",
  USER_CREATE: "green", USER_UPDATE: "blue", USER_DELETE: "red",
  ROLE_CREATE: "green", ROLE_UPDATE: "blue", ROLE_DELETE: "red",
  SETTINGS_UPDATE: "amber", PASSWORD_CHANGE: "amber", BACKUP: "gold", SYSTEM_SEED: "slate",
};

export default function AuditClient() {
  const { t } = useI18n();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actions, setActions] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filtersQs = useCallback(() => {
    const sp = new URLSearchParams();
    if (search) sp.set("search", search);
    if (action) sp.set("action", action);
    if (dateFrom) sp.set("dateFrom", dateFrom);
    if (dateTo) sp.set("dateTo", dateTo);
    return sp;
  }, [search, action, dateFrom, dateTo]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = filtersQs();
      sp.set("page", String(page));
      const res = await fetch(`/api/audit?${sp.toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRows(data.rows);
      setTotal(data.total);
      setActions(data.actions);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [page, filtersQs, t]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  return (
    <div>
      <PageHeader
        title={t("a.title")}
        subtitle={t("a.sub")}
        actions={
          <>
            <Can menu="audit" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/reports/audit?format=xlsx&${filtersQs().toString()}`; }}>
                <FileSpreadsheet className="h-4 w-4" /> {t("c.excel")}
              </Button>
            </Can>
            <Can menu="audit" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/reports/audit?format=csv&${filtersQs().toString()}`; }}>
                <FileSpreadsheet className="h-4 w-4" /> {t("c.csv")}
              </Button>
            </Can>
            <Can menu="audit" flag="print">
              <Button variant="gold" size="sm" onClick={() => window.open(`/api/reports/audit?format=pdf&${filtersQs().toString()}`, "_blank")}>
                <Printer className="h-4 w-4" /> {t("a.printReport")}
              </Button>
            </Can>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="ps-8" placeholder={t("a.searchPh")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select className="w-auto" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label={t("c.action")}>
          <option value="">{t("r.anyAction")}</option>
          {actions.map((a) => <option key={a}>{a}</option>)}
        </Select>
        <Input type="date" className="w-auto" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} aria-label={t("c.from")} />
        <span className="text-xs text-slate-400">{t("r.to")}</span>
        <Input type="date" className="w-auto" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} aria-label={t("c.to")} />
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("a.none")} />
      ) : (
        <>
          <TableWrap>
            <thead className="bg-slate-50">
              <tr><Th className="w-8" /><Th>{t("c.timePkt")}</Th><Th>{t("c.operator")}</Th><Th>{t("c.action")}</Th><Th>{t("c.entity")}</Th><Th>{t("c.id")}</Th><Th>{t("c.ip")}</Th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr className="cursor-pointer hover:bg-brand-50/40" onClick={() => setExpanded(expanded === r.id ? null : r.id)}>
                    <Td>{expanded === r.id ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400 rtl:rotate-180" />}</Td>
                    <Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}</Td>
                    <Td className="font-semibold">{r.username}</Td>
                    <Td><Badge tone={ACTION_TONES[r.action] ?? "slate"}>{r.action}</Badge></Td>
                    <Td className="text-xs">{r.entity || "—"}</Td>
                    <Td className="font-mono text-xs">{r.entityId || "—"}</Td>
                    <Td className="font-mono text-xs">{r.ip || "—"}</Td>
                  </tr>
                  {expanded === r.id && (
                    <tr className="bg-slate-50">
                      <td colSpan={7} className="px-6 py-3">
                        <pre dir="ltr" className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-brand-950 p-3 text-[11px] leading-5 text-brand-100">
                          {r.details ? JSON.stringify(r.details, null, 2) : t("a.noDetails")}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageSize={25} total={total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
