"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, ShieldCheck } from "lucide-react";
import { Button, Input, Select, Field, Toggle, Badge, Th, Td, TableWrap, Spinner, Modal, Confirm, PageHeader, ErrorNote } from "@/components/ui";
import { Can, usePerms } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { fmtDateTime } from "@/lib/cnic";

interface UserItem {
  id: number; username: string; fullName: string; email: string; roleId: number;
  roleName: string; roleIsSystem: boolean; isActive: boolean; lastLoginAt: string | null; createdAt: string;
}
interface RoleOption { id: number; name: string }

export default function UsersClient() {
  const { user: me } = usePerms();
  const { t } = useI18n();
  const [rows, setRows] = useState<UserItem[]>([]);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [form, setForm] = useState({ username: "", fullName: "", email: "", roleId: "", password: "", isActive: true });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<UserItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRows(data.rows);
      setRoleOptions(data.roles ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ username: "", fullName: "", email: "", roleId: roleOptions[0] ? String(roleOptions[0].id) : "", password: "", isActive: true });
    setModalOpen(true);
    setError("");
  };
  const openEdit = (u: UserItem) => {
    setEditing(u);
    setForm({ username: u.username, fullName: u.fullName, email: u.email, roleId: String(u.roleId), password: "", isActive: u.isActive });
    setModalOpen(true);
    setError("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    const payload = { ...form, roleId: Number(form.roleId) };
    const res = await fetch(editing ? `/api/users/${editing.id}` : "/api/users", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
    const res = await fetch(`/api/users/${deleting.id}`, { method: "DELETE" });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) { setError(data.error ?? t("c.deleteFailed")); setDeleting(null); return; }
    setDeleting(null);
    await load();
  };

  return (
    <div>
      <PageHeader
        title={t("u.title")}
        subtitle={t("u.sub")}
        actions={<Can menu="users" flag="add"><Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> {t("u.add")}</Button></Can>}
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {loading ? (
        <Spinner />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr><Th>{t("u.user")}</Th><Th>{t("app.username")}</Th><Th>{t("u.role")}</Th><Th>{t("c.status")}</Th><Th>{t("u.lastLogin")}</Th><Th className="text-end">{t("c.actions")}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-brand-50/40">
                <Td>
                  <span className="font-semibold text-slate-800" dir="auto">{u.fullName}</span>
                  {u.id === me.userId && <Badge tone="gold" className="ms-2">{t("c.you")}</Badge>}
                  <span className="block text-[11px] text-slate-400">{u.email || "—"}</span>
                </Td>
                <Td className="font-mono text-xs">{u.username}</Td>
                <Td><Badge tone={u.roleIsSystem ? "gold" : "blue"}>{u.roleIsSystem && <ShieldCheck className="h-3 w-3" />}{u.roleName}</Badge></Td>
                <Td>{u.isActive ? <Badge tone="green">{t("c.active")}</Badge> : <Badge tone="red">{t("u.disabled")}</Badge>}</Td>
                <Td className="text-xs">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : t("c.never")}</Td>
                <Td className="text-end">
                  <span className="inline-flex gap-0.5">
                    <Can menu="users" flag="edit">
                      <button onClick={() => openEdit(u)} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700" title={t("u.editTitle")} aria-label={`${t("c.edit")} ${u.username}`}><Pencil className="h-4 w-4" /></button>
                    </Can>
                    <Can menu="users" flag="delete">
                      {u.id !== me.userId && (
                        <button onClick={() => setDeleting(u)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title={t("u.deleteTitle")} aria-label={`${t("c.delete")} ${u.username}`}><Trash2 className="h-4 w-4" /></button>
                      )}
                    </Can>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `${t("u.editTitle")} — ${editing.username}` : t("u.add")}>
        <div className="grid gap-3 sm:grid-cols-2">
          {!editing && (
            <Field label={t("app.username")} required hint={t("u.usernameHint")}>
              <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} maxLength={50} className="font-mono" dir="ltr" />
            </Field>
          )}
          <Field label={t("u.fullName")} required><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} maxLength={120} dir="auto" /></Field>
          <Field label={t("u.email")}><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={160} dir="ltr" /></Field>
          <Field label={t("u.role")} required>
            <Select value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} disabled={editing?.id === me.userId}>
              {roleOptions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label={editing ? t("u.resetPwd") : t("app.password")} required={!editing} hint={t("app.pwdPolicy")}>
            <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editing ? t("u.keepCurrent") : ""} />
          </Field>
          <div className="flex items-end pb-1">
            <Toggle checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label={t("u.accountActive")} />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("c.cancel")}</Button>
          <Button onClick={save} loading={saving}>{t("u.saveUser")}</Button>
        </div>
      </Modal>

      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        loading={saving}
        title={t("u.deleteTitle")}
        message={<><b>{deleting?.username}</b> ({deleting?.fullName}) — {t("u.deleteMsg")}</>}
      />
    </div>
  );
}
