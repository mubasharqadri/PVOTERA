"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button, Input, Select, Field, Badge, Th, Td, TableWrap, Spinner, EmptyState, Modal, Confirm, PageHeader, ErrorNote } from "@/components/ui";
import { Can } from "@/components/perm";
import { useI18n } from "@/components/lang";
import type { Constituency } from "@/lib/types";

interface Row extends Constituency { voterCount: number }
interface FormState { code: string; name: string; type: string; district: string; province: string }
const EMPTY: FormState = { code: "", name: "", type: "National", district: "", province: "" };

export default function ConstituenciesClient() {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/constituencies");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRows(data.rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModalOpen(true); setError(""); };
  const openEdit = (r: Row) => { setEditing(r); setForm({ code: r.code, name: r.name, type: r.type, district: r.district, province: r.province }); setModalOpen(true); setError(""); };

  const save = async () => {
    setSaving(true);
    setError("");
    const res = await fetch(editing ? `/api/constituencies/${editing.id}` : "/api/constituencies", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) return setError(data.error ?? t("c.saveFailed"));
    setModalOpen(false);
    await load();
  };

  const doDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    const res = await fetch(`/api/constituencies/${deleting.id}`, { method: "DELETE" });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) { setError(data.error ?? t("c.deleteFailed")); setDeleting(null); return; }
    setDeleting(null);
    await load();
  };

  return (
    <div>
      <PageHeader
        title={t("k.title")}
        subtitle={t("k.sub")}
        actions={<Can menu="constituencies" flag="add"><Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> {t("k.add")}</Button></Can>}
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t("k.none")} hint={t("k.noneHint")} />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr><Th>{t("k.code")}</Th><Th>{t("k.name")}</Th><Th>{t("k.type")}</Th><Th>{t("k.district")}</Th><Th>{t("k.province")}</Th><Th className="text-end">{t("k.voters")}</Th><Th className="text-end">{t("c.actions")}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-brand-50/40">
                <Td className="font-mono font-bold text-brand-800">{r.code}</Td>
                <Td className="font-semibold">{r.name}</Td>
                <Td><Badge tone={r.type === "National" ? "gold" : "blue"}>{t(r.type === "National" ? "k.national" : "k.provincial")}</Badge></Td>
                <Td>{r.district || "—"}</Td>
                <Td>{r.province || "—"}</Td>
                <Td className="text-end font-bold">{r.voterCount.toLocaleString()}</Td>
                <Td className="text-end">
                  <span className="inline-flex gap-0.5">
                    <Can menu="constituencies" flag="edit">
                      <button onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700" title={t("c.edit")} aria-label={`${t("c.edit")} ${r.code}`}><Pencil className="h-4 w-4" /></button>
                    </Can>
                    <Can menu="constituencies" flag="delete">
                      <button onClick={() => setDeleting(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title={t("c.delete")} aria-label={`${t("c.delete")} ${r.code}`}><Trash2 className="h-4 w-4" /></button>
                    </Can>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `${t("c.edit")} ${editing.code}` : t("k.add")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("k.code")} required hint={t("k.codeHint")}><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={20} className="font-mono" dir="ltr" /></Field>
          <Field label={t("k.name")} required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} dir="auto" /></Field>
          <Field label={t("k.type")}>
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="National">{t("k.national")}</option>
              <option value="Provincial">{t("k.provincial")}</option>
            </Select>
          </Field>
          <Field label={t("k.district")}><Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} maxLength={80} dir="auto" /></Field>
          <Field label={t("k.province")} className="sm:col-span-2"><Input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} maxLength={60} dir="auto" /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("c.cancel")}</Button>
          <Button onClick={save} loading={saving}>{t("c.save")}</Button>
        </div>
      </Modal>

      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        loading={saving}
        title={t("k.deleteTitle")}
        message={<><b>{deleting?.code} — {deleting?.name}</b> — {t("k.deleteMsg")}</>}
      />
    </div>
  );
}
