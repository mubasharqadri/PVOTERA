"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Eye, Pencil, Trash2, FileSpreadsheet, Search, Plane, Accessibility, ShieldCheck, ShieldAlert, Fingerprint, ScanFace, UserRound, FileText } from "lucide-react";
import { Button, Input, Select, Badge, Th, Td, TableWrap, Pagination, Spinner, EmptyState, Confirm, PageHeader } from "@/components/ui";
import { Can } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { tOpt } from "@/lib/i18n";
import { formatCnic, ageFromDob } from "@/lib/cnic";
import { GENDERS, NADRA_STATUSES } from "@/lib/constants";
import type { Constituency, VoterListItem } from "@/lib/types";

interface Filters {
  search: string;
  constituencyId: string;
  status: string;
  gender: string;
  abroad: string;
  disability: string;
  nadra: string;
}

const EMPTY: Filters = { search: "", constituencyId: "", status: "", gender: "", abroad: "", disability: "", nadra: "" };

const NADRA_KEYS: Record<string, string> = {
  Unverified: "v.unverified", "Format Verified": "v.formatVerified", Verified: "v.verified", Mismatch: "v.mismatch",
};

export default function VotersClient({ constituencies }: { constituencies: Constituency[] }) {
  const router = useRouter();
  const { lang, t } = useI18n();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<VoterListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<VoterListItem | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState("");

  const queryString = useCallback(() => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) sp.set(k, v);
    return sp;
  }, [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sp = queryString();
      sp.set("page", String(page));
      sp.set("pageSize", "20");
      const res = await fetch(`/api/voters?${sp.toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRows(data.rows);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [page, queryString, t]);

  useEffect(() => {
    const timer = setTimeout(load, filters.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, filters.search]);

  const setFilter = (k: keyof Filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };

  const doDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      const res = await fetch(`/api/voters/${deleting.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? t("c.deleteFailed"));
      } else {
        setDeleting(null);
        await load();
        router.refresh();
      }
    } finally {
      setBusyDelete(false);
    }
  };

  const gLabel = (g: string) => tOpt(lang, `c.${g.toLowerCase()}`, g);
  const nLabel = (s: string) => tOpt(lang, NADRA_KEYS[s] ?? "", s);

  return (
    <div>
      <PageHeader
        title={t("vr.title")}
        subtitle={t("vr.sub", { n: total.toLocaleString() })}
        actions={
          <>
            <Can menu="voters" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/excel/export?dataset=voters&${queryString().toString()}`; }}>
                <FileSpreadsheet className="h-4 w-4" /> {t("vr.exportExcel")}
              </Button>
            </Can>
            <Can menu="voters" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/excel/export?dataset=voters&format=csv&${queryString().toString()}`; }}>
                <FileText className="h-4 w-4" /> {t("vr.exportCsv")}
              </Button>
            </Can>
            <Can menu="voters" flag="add">
              <Link href="/voters/new"><Button size="sm"><Plus className="h-4 w-4" /> {t("vr.register")}</Button></Link>
            </Can>
          </>
        }
      />

      <div className="mb-4 grid gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-3 lg:grid-cols-7">
        <div className="relative sm:col-span-3 lg:col-span-2">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="ps-8" placeholder={t("vr.searchPh")} value={filters.search} onChange={(e) => setFilter("search", e.target.value)} />
        </div>
        <Select value={filters.constituencyId} onChange={(e) => setFilter("constituencyId", e.target.value)} aria-label={t("c.constituency")}>
          <option value="">{t("vr.allConst")}</option>
          {constituencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </Select>
        <Select value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label={t("c.status")}>
          <option value="">{t("vr.anyStatus")}</option>
          <option value="Active">{t("c.active")}</option>
          <option value="Deceased">{t("c.deceased")}</option>
        </Select>
        <Select value={filters.gender} onChange={(e) => setFilter("gender", e.target.value)} aria-label={t("c.gender")}>
          <option value="">{t("vr.anyGender")}</option>
          {GENDERS.map((g) => <option key={g} value={g}>{gLabel(g)}</option>)}
        </Select>
        <Select value={filters.nadra} onChange={(e) => setFilter("nadra", e.target.value)} aria-label={t("v.nadraStatus")}>
          <option value="">{t("vr.anyNadra")}</option>
          {NADRA_STATUSES.map((s) => <option key={s} value={s}>{nLabel(s)}</option>)}
        </Select>
        <div className="flex gap-2">
          <Select value={filters.abroad} onChange={(e) => setFilter("abroad", e.target.value)} aria-label={t("vr.location")}>
            <option value="">{t("vr.location")}</option>
            <option value="0">{t("v.inPakistan")}</option>
            <option value="1">{t("v.abroad")}</option>
          </Select>
          <Select value={filters.disability} onChange={(e) => setFilter("disability", e.target.value)} aria-label={t("v.disability")}>
            <option value="">{t("v.disability")}</option>
            <option value="1">{t("vr.withDisability")}</option>
          </Select>
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("vr.noMatch")} hint={t("vr.adjustFilters")} />
      ) : (
        <>
          <TableWrap>
            <thead className="bg-slate-50">
              <tr>
                <Th>{t("v.voter")}</Th>
                <Th>{t("c.voterNo")}</Th>
                <Th>{t("v.cnic")}</Th>
                <Th>{t("v.genderAge")}</Th>
                <Th>{t("c.mobile")}</Th>
                <Th>{t("c.constituency")}</Th>
                <Th>{t("v.flags")}</Th>
                <Th className="text-end">{t("c.actions")}</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((v) => (
                <tr key={v.id} className="hover:bg-brand-50/40">
                  <Td>
                    <Link href={`/voters/${v.id}`} className="flex items-center gap-2.5">
                      {v.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={v.photo} alt="" className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200" />
                      ) : (
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-brand-600"><UserRound className="h-4 w-4" /></span>
                      )}
                      <span>
                        <span className="block font-semibold text-slate-800" dir="auto">{v.fullName}</span>
                        <span className="block text-[11px] text-slate-400" dir="auto">{v.fatherName || "—"}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="font-mono text-xs">{v.voterNo}</Td>
                  <Td className="font-mono text-xs">{formatCnic(v.cnic)}</Td>
                  <Td>{gLabel(v.gender)} · {ageFromDob(v.dob) ?? "—"}</Td>
                  <Td className="font-mono text-xs">{v.mobile || "—"}</Td>
                  <Td><Badge tone="slate">{v.constituencyCode}</Badge></Td>
                  <Td>
                    <span className="flex flex-wrap items-center gap-1">
                      {v.status === "Deceased" ? <Badge tone="red">{t("c.deceased")}</Badge> : <Badge tone="green">{t("c.active")}</Badge>}
                      {v.abroad && <span title={`${t("v.abroad")} — ${v.country}, ${v.city}`}><Plane className="h-3.5 w-3.5 text-sky-500" /></span>}
                      {v.disability && <span title={`${t("v.disability")} — ${v.disabilityType}`}><Accessibility className="h-3.5 w-3.5 text-gold-500" /></span>}
                      {v.nadraStatus === "Verified" || v.nadraStatus === "Format Verified" ? (
                        <span title={`${t("v.nadraStatus")}: ${nLabel(v.nadraStatus)}`}><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /></span>
                      ) : v.nadraStatus === "Mismatch" ? (
                        <span title={t("v.mismatch")}><ShieldAlert className="h-3.5 w-3.5 text-rose-500" /></span>
                      ) : null}
                      {v.faceEnrolledAt && <span title={t("v.faceEnr")}><ScanFace className="h-3.5 w-3.5 text-brand-500" /></span>}
                      {v.thumbEnrolledAt && <span title={t("v.thumbEnr")}><Fingerprint className="h-3.5 w-3.5 text-brand-500" /></span>}
                    </span>
                  </Td>
                  <Td className="text-end">
                    <span className="inline-flex gap-0.5">
                      <Link href={`/voters/${v.id}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700" title={t("vr.viewProfile")} aria-label={`${t("c.view")} ${v.fullName}`}>
                        <Eye className="h-4 w-4" />
                      </Link>
                      <Can menu="voters" flag="edit">
                        <Link href={`/voters/${v.id}/edit`} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700" title={t("c.edit")} aria-label={`${t("c.edit")} ${v.fullName}`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Can>
                      <Can menu="voters" flag="delete">
                        <button onClick={() => setDeleting(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title={t("c.delete")} aria-label={`${t("c.delete")} ${v.fullName}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </Can>
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageSize={20} total={total} onPage={setPage} />
        </>
      )}

      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        loading={busyDelete}
        title={t("vr.deleteTitle")}
        message={<><b>{deleting?.fullName}</b> ({deleting?.voterNo}) — {t("vr.deleteMsg")}</>}
      />
    </div>
  );
}
