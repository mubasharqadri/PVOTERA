"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2, Copy, ShieldCheck, KeyRound } from "lucide-react";
import { Button, Input, Field, Badge, Spinner, Confirm, PageHeader, ErrorNote, Card, cn } from "@/components/ui";
import { useCan } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { MENUS, MENU_GROUPS, GROUP_KEYS, FLAGS, type Flag } from "@/lib/menus";

interface PermRow { menuKey: string; canView: boolean; canAdd: boolean; canEdit: boolean; canDelete: boolean; canPrint: boolean; canExport: boolean; canImport: boolean }
interface RoleItem { id: number; name: string; description: string; isSystem: boolean; userCount: number; permissions: PermRow[] }
type Matrix = Record<string, Record<Flag, boolean>>;

const FLAG_COL: Record<Flag, keyof PermRow> = {
  view: "canView", add: "canAdd", edit: "canEdit", delete: "canDelete", print: "canPrint", export: "canExport", import: "canImport",
};

function toMatrix(perms: PermRow[]): Matrix {
  const m: Matrix = {};
  for (const menu of MENUS) {
    const row = perms.find((p) => p.menuKey === menu.key);
    m[menu.key] = { view: false, add: false, edit: false, delete: false, print: false, export: false, import: false };
    if (row) for (const f of FLAGS) m[menu.key][f] = Boolean(row[FLAG_COL[f]]);
  }
  return m;
}

const emptyMatrix = (): Matrix => toMatrix([]);

export default function RolesClient() {
  const { lang, t } = useI18n();
  const canEdit = useCan("roles", "edit");
  const canAdd = useCan("roles", "add");
  const canDelete = useCan("roles", "delete");
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<number | "new">(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [matrix, setMatrix] = useState<Matrix>(emptyMatrix());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<RoleItem | null>(null);

  const fullMatrix = (): Matrix => {
    const m = emptyMatrix();
    for (const menu of MENUS) for (const f of menu.flags) m[menu.key][f] = true;
    return m;
  };

  const selectRole = useCallback((r: RoleItem) => {
    setSelectedId(r.id);
    setName(r.name);
    setDescription(r.description);
    setMatrix(r.isSystem ? fullMatrix() : toMatrix(r.permissions));
    setNotice("");
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async (select?: number) => {
    setLoading(true);
    try {
      const res = await fetch("/api/roles");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
      setRoles(data.rows);
      const target = select ?? (data.rows[0]?.id as number | undefined);
      if (target) {
        const role = data.rows.find((r: RoleItem) => r.id === target) ?? data.rows[0];
        selectRole(role);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("c.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [selectRole, t]);

  useEffect(() => { void load(); }, [load]);

  const startNew = () => {
    setSelectedId("new");
    setName("");
    setDescription("");
    setMatrix(emptyMatrix());
    setNotice("");
    setError("");
  };

  const clone = () => {
    setSelectedId("new");
    setName(`${name} (Copy)`.slice(0, 60));
    setNotice(t("ro.cloned"));
  };

  const selectedRole = roles.find((r) => r.id === selectedId);
  const readOnly = Boolean(selectedRole?.isSystem) || !canEdit;

  const toggle = (menuKey: string, flag: Flag) => {
    if (readOnly) return;
    setMatrix((m) => ({ ...m, [menuKey]: { ...m[menuKey], [flag]: !m[menuKey][flag] } }));
  };

  const toggleRow = (menuKey: string) => {
    if (readOnly) return;
    const menu = MENUS.find((m) => m.key === menuKey);
    if (!menu) return;
    const allOn = menu.flags.every((f) => matrix[menuKey][f]);
    setMatrix((m) => {
      const row = { ...m[menuKey] };
      for (const f of menu.flags) row[f] = !allOn;
      return { ...m, [menuKey]: row };
    });
  };

  const toggleColumn = (flag: Flag) => {
    if (readOnly) return;
    const applicable = MENUS.filter((m) => m.flags.includes(flag));
    const allOn = applicable.every((m) => matrix[m.key][flag]);
    setMatrix((m) => {
      const next = { ...m };
      for (const menu of applicable) next[menu.key] = { ...next[menu.key], [flag]: !allOn };
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    const permissions = MENUS.map((m) => ({ menuKey: m.key, ...matrix[m.key] }));
    const isNew = selectedId === "new";
    const res = await fetch(isNew ? "/api/roles" : `/api/roles/${selectedId}`, {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, permissions }),
    });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) return setError(data.error ?? t("c.saveFailed"));
    setNotice(t("ro.saved"));
    await load(isNew ? data.id : (selectedId as number));
  };

  const doDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    const res = await fetch(`/api/roles/${deleting.id}`, { method: "DELETE" });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) { setError(data.error ?? t("c.deleteFailed")); setDeleting(null); return; }
    setDeleting(null);
    await load();
  };

  return (
    <div>
      <PageHeader
        title={t("ro.title")}
        subtitle={t("ro.sub")}
        actions={canAdd && <Button size="sm" onClick={startNew}><Plus className="h-4 w-4" /> {t("ro.new")}</Button>}
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</div>}

      {loading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="space-y-2">
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => selectRole(r)}
                className={cn(
                  "w-full rounded-xl border p-3 text-start transition-colors",
                  selectedId === r.id ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-slate-200 bg-white hover:border-brand-300",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-800">{r.name}</span>
                  {r.isSystem ? <Badge tone="gold"><ShieldCheck className="h-3 w-3" /> {t("ro.system")}</Badge> : <Badge tone="blue">{t("ro.usersN", { n: r.userCount })}</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{r.description}</p>
              </button>
            ))}
            {selectedId === "new" && (
              <div className="rounded-xl border border-dashed border-brand-400 bg-brand-50 p-3 text-sm font-bold text-brand-700">
                <KeyRound className="me-1 inline h-4 w-4" /> {t("ro.newUnsaved")}
              </div>
            )}
          </div>

          <Card
            title={selectedId === "new" ? t("ro.createRole") : `${t("ro.editing")}: ${name}`}
            actions={
              <>
                {selectedRole && !selectedRole.isSystem && canAdd && (
                  <Button variant="secondary" size="sm" onClick={clone}><Copy className="h-3.5 w-3.5" /> {t("ro.clone")}</Button>
                )}
                {selectedRole && !selectedRole.isSystem && canDelete && (
                  <Button variant="danger" size="sm" onClick={() => setDeleting(selectedRole)}><Trash2 className="h-3.5 w-3.5" /> {t("c.delete")}</Button>
                )}
                {!readOnly && (
                  <Button size="sm" onClick={save} loading={saving}><Save className="h-3.5 w-3.5" /> {t("ro.saveRole")}</Button>
                )}
              </>
            }
          >
            {selectedRole?.isSystem && (
              <div className="mb-3 rounded-lg border border-gold-400 bg-yellow-50 px-3 py-2 text-xs text-gold-600">{t("ro.systemNote")}</div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("ro.roleName")} required>
                <Input value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly} maxLength={60} />
              </Field>
              <Field label={t("ro.description")}>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} disabled={readOnly} maxLength={300} />
              </Field>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="bg-brand-900 text-white">
                  <tr>
                    <th className="px-3 py-2 text-start text-[11px] font-bold uppercase tracking-wider">{t("ro.matrixCol")}</th>
                    {FLAGS.map((f) => (
                      <th key={f} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => toggleColumn(f)}
                          disabled={readOnly}
                          className="text-[11px] font-bold uppercase tracking-wider text-white hover:text-gold-300 disabled:cursor-default"
                          title={t("ro.toggleColHint")}
                        >
                          {t(`f.${f}`)}
                        </button>
                      </th>
                    ))}
                    <th className="px-2 py-2 text-center text-[11px] font-bold uppercase tracking-wider">{t("c.all")}</th>
                  </tr>
                </thead>
                <tbody>
                  {MENU_GROUPS.map((group) => {
                    const items = MENUS.filter((m) => m.group === group);
                    return [
                      <tr key={`g-${group}`} className="bg-brand-50">
                        <td colSpan={9} className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-brand-700">{t(GROUP_KEYS[group])}</td>
                      </tr>,
                      ...items.map((m) => (
                        <tr key={m.key} className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="px-3 py-1.5">
                            <span className="text-[13px] font-medium text-slate-700">{lang === "ur" ? m.labelUr : m.label}</span>
                            <span className="block font-mono text-[10px] text-slate-400">{m.key}</span>
                          </td>
                          {FLAGS.map((f) => (
                            <td key={f} className="px-2 py-1.5 text-center">
                              {m.flags.includes(f) ? (
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 accent-brand-700"
                                  checked={matrix[m.key]?.[f] ?? false}
                                  onChange={() => toggle(m.key, f)}
                                  disabled={readOnly}
                                  aria-label={`${t(`f.${f}`)} ${m.label}`}
                                />
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          ))}
                          <td className="px-2 py-1.5 text-center">
                            <button type="button" onClick={() => toggleRow(m.key)} disabled={readOnly} className="text-[10px] font-bold text-brand-600 hover:underline disabled:text-slate-300">
                              {t("c.toggle")}
                            </button>
                          </td>
                        </tr>
                      )),
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        loading={saving}
        title={t("ro.deleteTitle")}
        message={<><b>{deleting?.name}</b> — {t("ro.deleteMsg")}</>}
      />
    </div>
  );
}
