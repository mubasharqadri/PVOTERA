"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fingerprint, ScanFace, Search, Save, Trash2 } from "lucide-react";
import { Button, Input, Select, Badge, Th, Td, TableWrap, Spinner, EmptyState, Modal, Confirm, PageHeader, ErrorNote, StatCard } from "@/components/ui";
import PhotoCapture from "@/components/PhotoCapture";
import { useCan } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { fmtDateTime } from "@/lib/cnic";
import type { VoterListItem } from "@/lib/types";

export default function BiometricsClient() {
  const router = useRouter();
  const { t } = useI18n();
  const canEnroll = useCan("biometrics", "edit");
  const canClear = useCan("biometrics", "delete");
  const [rows, setRows] = useState<VoterListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [target, setTarget] = useState<VoterListItem | null>(null);
  const [face, setFace] = useState("");
  const [thumb, setThumb] = useState("");
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState<VoterListItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ pageSize: "100" });
      if (search) sp.set("search", search);
      const res = await fetch(`/api/voters?${sp.toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      let list: VoterListItem[] = data.rows;
      if (filter === "face-missing") list = list.filter((v) => !v.faceEnrolledAt);
      if (filter === "thumb-missing") list = list.filter((v) => !v.thumbEnrolledAt);
      if (filter === "complete") list = list.filter((v) => v.faceEnrolledAt && v.thumbEnrolledAt);
      setRows(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [search, filter, t]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const openEnroll = (v: VoterListItem) => {
    setTarget(v);
    setFace(v.faceImage);
    setThumb(v.thumbImage);
    setError("");
  };

  const save = async () => {
    if (!target) return;
    setSaving(true);
    setError("");
    const res = await fetch(`/api/voters/${target.id}/biometrics`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ faceImage: face, thumbImage: thumb }),
    });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) return setError(data.error ?? "Enrollment failed");
    setTarget(null);
    await load();
    router.refresh();
  };

  const clear = async () => {
    if (!clearing) return;
    setSaving(true);
    const res = await fetch(`/api/voters/${clearing.id}/biometrics`, { method: "DELETE" });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) setError(data.error ?? t("c.deleteFailed"));
    setClearing(null);
    await load();
    router.refresh();
  };

  const faceCount = rows.filter((r) => r.faceEnrolledAt).length;
  const thumbCount = rows.filter((r) => r.thumbEnrolledAt).length;

  return (
    <div>
      <PageHeader title={t("b.title")} subtitle={t("b.sub")} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label={t("b.inView")} value={rows.length} icon={<ScanFace className="h-4 w-4" />} />
        <StatCard label={t("d.faceEnrolled")} value={faceCount} sub={t("b.ofListed", { p: rows.length ? Math.round((faceCount / rows.length) * 100) : 0 })} icon={<ScanFace className="h-4 w-4" />} tone="gold" />
        <StatCard label={t("d.thumbEnrolled")} value={thumbCount} sub={t("b.ofListed", { p: rows.length ? Math.round((thumbCount / rows.length) * 100) : 0 })} icon={<Fingerprint className="h-4 w-4" />} tone="sky" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="ps-8" placeholder={t("vr.searchPh")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={t("b.title")}>
          <option value="">{t("b.allVoters")}</option>
          <option value="face-missing">{t("b.faceMissing")}</option>
          <option value="thumb-missing">{t("b.thumbMissing")}</option>
          <option value="complete">{t("b.fullyEnrolled")}</option>
        </Select>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("b.none")} />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr><Th>{t("v.voter")}</Th><Th>{t("c.constituency")}</Th><Th>{t("v.face")}</Th><Th>{t("v.thumb")}</Th><Th className="text-end">{t("c.actions")}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((v) => (
              <tr key={v.id} className="hover:bg-brand-50/40">
                <Td>
                  <Link href={`/voters/${v.id}`} className="font-semibold text-brand-700 hover:underline" dir="auto">{v.fullName}</Link>
                  <span className="block font-mono text-[11px] text-slate-400">{v.voterNo}</span>
                </Td>
                <Td><Badge tone="slate">{v.constituencyCode}</Badge></Td>
                <Td>{v.faceEnrolledAt ? <><Badge tone="green"><ScanFace className="h-3 w-3" /> {t("v.enrolled")}</Badge><span className="block text-[10px] text-slate-400">{fmtDateTime(v.faceEnrolledAt)}</span></> : <Badge tone="amber">{t("v.missing")}</Badge>}</Td>
                <Td>{v.thumbEnrolledAt ? <><Badge tone="green"><Fingerprint className="h-3 w-3" /> {t("v.enrolled")}</Badge><span className="block text-[10px] text-slate-400">{fmtDateTime(v.thumbEnrolledAt)}</span></> : <Badge tone="amber">{t("v.missing")}</Badge>}</Td>
                <Td className="text-end">
                  <span className="inline-flex gap-1">
                    {canEnroll && <Button size="sm" variant="secondary" onClick={() => openEnroll(v)}><ScanFace className="h-3.5 w-3.5" /> {t("b.enrollUpdate")}</Button>}
                    {canClear && (v.faceEnrolledAt || v.thumbEnrolledAt) && (
                      <button onClick={() => setClearing(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title={t("b.clearTitle")} aria-label={`${t("c.clear")} ${v.fullName}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={`${t("b.enrollTitle")} — ${target?.fullName ?? ""}`} wide>
        <div className="flex flex-wrap gap-10">
          <PhotoCapture label={t("v.face")} kind="face" value={face} onChange={setFace} />
          <PhotoCapture label={t("v.thumb")} kind="thumb" value={thumb} onChange={setThumb} />
        </div>
        <p className="mt-3 text-[11px] text-slate-400">{t("b.matcherNote")}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setTarget(null)}>{t("c.cancel")}</Button>
          <Button onClick={save} loading={saving}><Save className="h-4 w-4" /> {t("b.saveEnrollment")}</Button>
        </div>
      </Modal>

      <Confirm
        open={Boolean(clearing)}
        onClose={() => setClearing(null)}
        onConfirm={clear}
        loading={saving}
        title={t("b.clearTitle")}
        message={<><b>{clearing?.fullName}</b> — {t("b.clearMsg")}</>}
        confirmLabel={t("c.clear")}
      />
    </div>
  );
}
