"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Check, X, Trash2, FileSpreadsheet, Printer, Search, ArrowRight, FileText } from "lucide-react";
import { Button, Input, Select, Textarea, Field, Badge, Th, Td, TableWrap, Spinner, EmptyState, Modal, Confirm, PageHeader, ErrorNote } from "@/components/ui";
import { Can, useCan } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { fmtDate, fmtDateTime, todayIso, formatCnic } from "@/lib/cnic";
import type { Constituency, VoterListItem } from "@/lib/types";

interface TransferItem {
  id: number; referenceNo: string; voterId: number; voterNo: string; voterName: string; cnic: string;
  fromCode: string; toCode: string; transferDate: string; reason: string; status: string;
  decidedByName: string; decidedAt: string | null; decisionNote: string;
}

export default function TransfersClient({ constituencies }: { constituencies: Constituency[] }) {
  const router = useRouter();
  const { t } = useI18n();
  const canDecide = useCan("transfers", "edit");
  const [rows, setRows] = useState<TransferItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const [deleting, setDeleting] = useState<TransferItem | null>(null);
  const [voterSearch, setVoterSearch] = useState("");
  const [voterOptions, setVoterOptions] = useState<VoterListItem[]>([]);
  const [form, setForm] = useState({ voterId: "", toConstituencyId: "", transferDate: todayIso(), reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (status) sp.set("status", status);
      if (search) sp.set("search", search);
      const res = await fetch(`/api/transfers?${sp.toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRows(data.rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [status, search, t]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    if (!newOpen) return;
    const timer = setTimeout(async () => {
      const sp = new URLSearchParams({ status: "Active", pageSize: "50" });
      if (voterSearch) sp.set("search", voterSearch);
      const res = await fetch(`/api/voters?${sp.toString()}`);
      const data = await res.json();
      if (data.ok) setVoterOptions(data.rows);
    }, 250);
    return () => clearTimeout(timer);
  }, [newOpen, voterSearch]);

  const decide = async (tr: TransferItem, action: "approve" | "reject") => {
    setBusyId(tr.id);
    setError("");
    const res = await fetch(`/api/transfers/${tr.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!data.ok) setError(data.error ?? "Decision failed");
    setBusyId(0);
    await load();
    router.refresh();
  };

  const createTransfer = async () => {
    setError("");
    const res = await fetch("/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voterId: Number(form.voterId), toConstituencyId: Number(form.toConstituencyId), transferDate: form.transferDate, reason: form.reason }),
    });
    const data = await res.json();
    if (!data.ok) return setError(data.error ?? "Could not create request");
    setNewOpen(false);
    setForm({ voterId: "", toConstituencyId: "", transferDate: todayIso(), reason: "" });
    await load();
  };

  const doDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    const res = await fetch(`/api/transfers/${deleting.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.ok) setError(data.error ?? t("c.deleteFailed"));
    setBusyId(0);
    setDeleting(null);
    await load();
  };

  const counts = { Pending: 0, Approved: 0, Rejected: 0 };
  for (const r of rows) if (r.status in counts) counts[r.status as keyof typeof counts] += 1;
  const selectedVoter = voterOptions.find((v) => String(v.id) === form.voterId);
  const statusLabel = (s: string) => t(`c.${s.toLowerCase()}`);

  return (
    <div>
      <PageHeader
        title={t("t.title")}
        subtitle={t("t.sub")}
        actions={
          <>
            <Can menu="rpt-transfers" flag="print">
              <Button variant="secondary" size="sm" onClick={() => window.open("/api/reports/transfers?format=pdf", "_blank")}><Printer className="h-4 w-4" /> {t("t.printRegister")}</Button>
            </Can>
            <Can menu="transfers" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = "/api/excel/export?dataset=transfers"; }}><FileSpreadsheet className="h-4 w-4" /> {t("c.excel")}</Button>
            </Can>
            <Can menu="transfers" flag="export">
              <Button variant="secondary" size="sm" onClick={() => { window.location.href = "/api/excel/export?dataset=transfers&format=csv"; }}><FileText className="h-4 w-4" /> {t("c.csv")}</Button>
            </Can>
            <Can menu="transfers" flag="add">
              <Button size="sm" onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> {t("t.new")}</Button>
            </Can>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="amber">{t("c.pending")} {counts.Pending}</Badge>
        <Badge tone="green">{t("c.approved")} {counts.Approved}</Badge>
        <Badge tone="red">{t("c.rejected")} {counts.Rejected}</Badge>
        <div className="relative ms-auto w-64">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="ps-8" placeholder={t("t.searchPh")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("c.status")}>
          <option value="">{t("vr.anyStatus")}</option>
          <option value="Pending">{t("c.pending")}</option>
          <option value="Approved">{t("c.approved")}</option>
          <option value="Rejected">{t("c.rejected")}</option>
        </Select>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("t.none")} hint={t("t.noneHint")} />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr>
              <Th>{t("c.reference")}</Th><Th>{t("c.date")}</Th><Th>{t("v.voter")}</Th><Th>{t("r.move")}</Th><Th>{t("c.status")}</Th><Th>{t("c.decidedBy")}</Th><Th>{t("c.reason")}</Th><Th className="text-end">{t("c.actions")}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((tr) => (
              <tr key={tr.id} className="hover:bg-brand-50/40">
                <Td className="font-mono text-xs">{tr.referenceNo}</Td>
                <Td>{fmtDate(tr.transferDate)}</Td>
                <Td>
                  <Link href={`/voters/${tr.voterId}`} className="font-semibold text-brand-700 hover:underline" dir="auto">{tr.voterName}</Link>
                  <span className="block font-mono text-[11px] text-slate-400">{tr.voterNo} · {formatCnic(tr.cnic)}</span>
                </Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Badge tone="slate">{tr.fromCode}</Badge>
                    <ArrowRight className="h-3.5 w-3.5 text-gold-500 rtl:rotate-180" />
                    <Badge tone="blue">{tr.toCode}</Badge>
                  </span>
                </Td>
                <Td>
                  <Badge tone={tr.status === "Approved" ? "green" : tr.status === "Rejected" ? "red" : "amber"}>{statusLabel(tr.status)}</Badge>
                </Td>
                <Td className="text-xs">{tr.decidedByName ? <>{tr.decidedByName}<span className="block text-[10px] text-slate-400">{fmtDateTime(tr.decidedAt)}</span></> : "—"}</Td>
                <Td className="max-w-[220px] truncate text-xs">{tr.reason || "—"}</Td>
                <Td className="text-end">
                  <span className="inline-flex gap-1">
                    {canDecide && tr.status === "Pending" && (
                      <>
                        <Button size="sm" onClick={() => decide(tr, "approve")} loading={busyId === tr.id} aria-label={t("c.approve")}><Check className="h-3.5 w-3.5" /> {t("c.approve")}</Button>
                        <Button size="sm" variant="secondary" onClick={() => decide(tr, "reject")} disabled={busyId === tr.id} aria-label={t("c.reject")}><X className="h-3.5 w-3.5" /></Button>
                      </>
                    )}
                    <Can menu="transfers" flag="delete">
                      {tr.status !== "Approved" && (
                        <button onClick={() => setDeleting(tr)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title={t("t.deleteReq")} aria-label={t("t.deleteReq")}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </Can>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title={t("t.newTitle")}>
        <div className="grid gap-3">
          <Field label={t("t.findVoter")}>
            <Input placeholder={t("t.findPh")} value={voterSearch} onChange={(e) => setVoterSearch(e.target.value)} />
          </Field>
          <Field label={t("v.voter")} required>
            <Select value={form.voterId} onChange={(e) => setForm({ ...form, voterId: e.target.value })}>
              <option value="">{t("c.select")}</option>
              {voterOptions.map((v) => <option key={v.id} value={v.id}>{v.voterNo} — {v.fullName} ({v.constituencyCode})</option>)}
            </Select>
          </Field>
          {selectedVoter && (
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{t("c.from")}: <b>{selectedVoter.constituencyCode} — {selectedVoter.constituencyName}</b></div>
          )}
          <Field label={t("vr.toConst")} required>
            <Select value={form.toConstituencyId} onChange={(e) => setForm({ ...form, toConstituencyId: e.target.value })}>
              <option value="">{t("c.select")}</option>
              {constituencies.filter((c) => !selectedVoter || c.id !== selectedVoter.constituencyId).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </Select>
          </Field>
          <Field label={t("v.transferDate")}><Input type="date" value={form.transferDate} onChange={(e) => setForm({ ...form, transferDate: e.target.value })} /></Field>
          <Field label={t("c.reason")}><Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={500} dir="auto" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNewOpen(false)}>{t("c.cancel")}</Button>
            <Button onClick={createTransfer} disabled={!form.voterId || !form.toConstituencyId}>{t("vr.createRequest")}</Button>
          </div>
        </div>
      </Modal>

      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        loading={busyId === deleting?.id}
        title={t("t.deleteTitle")}
        message={<><b>{deleting?.referenceNo}</b> — {t("t.deleteMsg")}</>}
      />
    </div>
  );
}
