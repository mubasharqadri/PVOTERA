"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldAlert, Search, CheckCircle2, XCircle, PlayCircle } from "lucide-react";
import { Button, Input, Select, Badge, Th, Td, TableWrap, Spinner, EmptyState, Modal, PageHeader, ErrorNote } from "@/components/ui";
import { useCan } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { tOpt } from "@/lib/i18n";
import { formatCnic, fmtDate, fmtDateTime, cnicExpiryState } from "@/lib/cnic";
import { NADRA_STATUSES } from "@/lib/constants";
import type { VoterListItem } from "@/lib/types";
import type { NadraResult } from "@/lib/nadra";

const NADRA_KEYS: Record<string, string> = {
  Unverified: "v.unverified", "Format Verified": "v.formatVerified", Verified: "v.verified", Mismatch: "v.mismatch",
};
const VALIDITY_KEYS: Record<string, string> = {
  Valid: "v.valid", "Expiring Soon": "v.expiringSoon", Expired: "v.expired", Unknown: "v.unknown",
};

export default function VerificationClient({ nadraMode, warnDays }: { nadraMode: "live" | "offline"; warnDays: number }) {
  const router = useRouter();
  const { lang, t } = useI18n();
  const canVerify = useCan("verification", "edit");
  const [rows, setRows] = useState<VoterListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [nadra, setNadra] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busyId, setBusyId] = useState(0);
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ voter: string; result: NadraResult } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ pageSize: "100" });
      if (search) sp.set("search", search);
      if (nadra) sp.set("nadra", nadra);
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
  }, [search, nadra, t]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const verifyOne = async (v: VoterListItem): Promise<NadraResult | null> => {
    const res = await fetch(`/api/voters/${v.id}/verify`, { method: "POST" });
    const data = await res.json();
    if (!data.ok) {
      setError(data.error ?? "Verification failed");
      return null;
    }
    return data.result as NadraResult;
  };

  const single = async (v: VoterListItem) => {
    setBusyId(v.id);
    setError("");
    const r = await verifyOne(v);
    if (r) setResult({ voter: `${v.fullName} (${v.voterNo})`, result: r });
    setBusyId(0);
    await load();
    router.refresh();
  };

  const runBulk = async () => {
    const targets = rows.filter((r) => selected.has(r.id));
    if (!targets.length) return;
    setBulk({ done: 0, total: targets.length });
    setError("");
    for (let i = 0; i < targets.length; i++) {
      await verifyOne(targets[i]);
      setBulk({ done: i + 1, total: targets.length });
    }
    setSelected(new Set());
    setBulk(null);
    await load();
    router.refresh();
  };

  const toggleAll = (checked: boolean) => setSelected(checked ? new Set(rows.map((r) => r.id)) : new Set());
  const nLabel = (s: string) => tOpt(lang, NADRA_KEYS[s] ?? "", s);
  const vLabel = (s: string) => tOpt(lang, VALIDITY_KEYS[s] ?? "", s);

  const nadraBadge = (s: string) =>
    s === "Verified" ? <Badge tone="green">{nLabel(s)}</Badge>
    : s === "Format Verified" ? <Badge tone="blue">{nLabel(s)}</Badge>
    : s === "Mismatch" ? <Badge tone="red">{nLabel(s)}</Badge>
    : <Badge tone="slate">{nLabel(s)}</Badge>;

  return (
    <div>
      <PageHeader
        title={t("n.title")}
        subtitle={t("n.sub", { n: total.toLocaleString() })}
        actions={
          canVerify && (
            <Button size="sm" onClick={runBulk} disabled={!selected.size || Boolean(bulk)} loading={Boolean(bulk)}>
              <PlayCircle className="h-4 w-4" />
              {bulk ? t("n.verifying", { a: bulk.done, b: bulk.total }) : t("n.verifySelected", { n: selected.size })}
            </Button>
          )
        }
      />

      <div className={`mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${nadraMode === "live" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sky-200 bg-sky-50 text-sky-800"}`}>
        {nadraMode === "live" ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />}
        <span>{nadraMode === "live" ? t("n.liveBanner") : t("n.offlineBanner")}</span>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="ps-8" placeholder={t("vr.searchPh")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-auto" value={nadra} onChange={(e) => setNadra(e.target.value)} aria-label={t("v.nadraStatus")}>
          <option value="">{t("vr.anyNadra")}</option>
          {NADRA_STATUSES.map((s) => <option key={s} value={s}>{nLabel(s)}</option>)}
        </Select>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("n.queueEmpty")} hint={t("n.queueHint")} />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr>
              <Th className="w-8"><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={selected.size === rows.length && rows.length > 0} onChange={(e) => toggleAll(e.target.checked)} aria-label={t("n.selectAll")} /></Th>
              <Th>{t("v.voter")}</Th><Th>{t("v.cnic")}</Th><Th>{t("n.expiry")}</Th><Th>{t("v.validity")}</Th><Th>{t("v.nadraStatus")}</Th><Th>{t("v.verifiedAt")}</Th><Th className="text-end">{t("c.action")}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((v) => {
              const state = cnicExpiryState(v.cnicExpiryDate, warnDays);
              return (
                <tr key={v.id} className="hover:bg-brand-50/40">
                  <Td><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={selected.has(v.id)} onChange={(e) => setSelected((s) => { const n = new Set(s); if (e.target.checked) n.add(v.id); else n.delete(v.id); return n; })} aria-label={`${t("c.view")} ${v.fullName}`} /></Td>
                  <Td>
                    <Link href={`/voters/${v.id}`} className="font-semibold text-brand-700 hover:underline" dir="auto">{v.fullName}</Link>
                    <span className="block font-mono text-[11px] text-slate-400">{v.voterNo}</span>
                  </Td>
                  <Td className="font-mono text-xs">{formatCnic(v.cnic)}</Td>
                  <Td>{fmtDate(v.cnicExpiryDate)}</Td>
                  <Td>
                    <Badge tone={state === "Expired" ? "red" : state === "Expiring Soon" ? "amber" : state === "Valid" ? "green" : "slate"}>{vLabel(state)}</Badge>
                  </Td>
                  <Td>{nadraBadge(v.nadraStatus)}</Td>
                  <Td className="text-xs">{v.nadraVerifiedAt ? fmtDateTime(v.nadraVerifiedAt) : "—"}</Td>
                  <Td className="text-end">
                    {canVerify && (
                      <Button size="sm" variant="secondary" onClick={() => single(v)} loading={busyId === v.id}>
                        <ShieldCheck className="h-3.5 w-3.5" /> {t("c.verify")}
                      </Button>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}

      <Modal open={Boolean(result)} onClose={() => setResult(null)} title={`${t("n.resultTitle")} — ${result?.voter ?? ""}`}>
        {result && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={result.result.status === "Mismatch" ? "red" : "green"}>{nLabel(result.result.status)}</Badge>
              <Badge tone={result.result.mode === "live" ? "blue" : "slate"}>{result.result.mode === "live" ? t("vr.liveNadra") : t("vr.offlineValid")}</Badge>
              <span className="text-xs text-slate-400">{t("vr.ref")}: {result.result.reference}</span>
            </div>
            <ul className="space-y-1.5">
              {result.result.checks.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  {c.pass ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
                  <span><b>{c.label}</b> — <span className="text-slate-500">{c.note}</span></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>
    </div>
  );
}
