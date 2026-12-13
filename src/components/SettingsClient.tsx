"use client";

import { useEffect, useState } from "react";
import { Save, Download, ShieldCheck, ShieldAlert, KeyRound } from "lucide-react";
import { Button, Input, Textarea, Select, Field, Card, PageHeader, Spinner, ErrorNote, SuccessNote, Badge } from "@/components/ui";
import { Can } from "@/components/perm";
import { useI18n } from "@/components/lang";
import type { Lang } from "@/lib/i18n";

interface Settings { orgName: string; orgAddress: string; reportFooter: string; cnicWarnDays: number; sessionHours: number; defaultLanguage: Lang }

export default function SettingsClient() {
  const { t } = useI18n();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [nadraMode, setNadraMode] = useState<"live" | "offline">("offline");
  const [version, setVersion] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.ok) {
        setSettings(data.settings);
        setNadraMode(data.nadraMode);
        setVersion(data.version);
      } else setError(data.error ?? t("c.loadFailed"));
    })();
  }, [t]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setError("");
    setNotice("");
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    setSaving(false);
    if (!data.ok) return setError(data.error ?? t("c.saveFailed"));
    setNotice(t("s.saved"));
  };

  if (!settings) return <Spinner />;

  return (
    <div>
      <PageHeader title={t("s.title")} subtitle={t("s.sub")} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <SuccessNote>{notice}</SuccessNote>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <Card title={t("s.reportIdentity")} actions={<Can menu="settings" flag="edit"><Button size="sm" onClick={save} loading={saving}><Save className="h-3.5 w-3.5" /> {t("c.save")}</Button></Can>}>
          <div className="grid gap-3">
            <Field label={t("s.orgName")} required>
              <Input value={settings.orgName} onChange={(e) => setSettings({ ...settings, orgName: e.target.value })} maxLength={120} dir="auto" />
            </Field>
            <Field label={t("s.orgAddress")}>
              <Input value={settings.orgAddress} onChange={(e) => setSettings({ ...settings, orgAddress: e.target.value })} maxLength={200} dir="auto" />
            </Field>
            <Field label={t("s.reportFooter")}>
              <Textarea value={settings.reportFooter} onChange={(e) => setSettings({ ...settings, reportFooter: e.target.value })} maxLength={160} dir="auto" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("s.cnicWarn")} hint="1–365">
                <Input type="number" min={1} max={365} value={settings.cnicWarnDays} onChange={(e) => setSettings({ ...settings, cnicWarnDays: Number(e.target.value) })} />
              </Field>
              <Field label={t("s.sessionHours")} hint={t("s.sessionHint")}>
                <Input type="number" min={1} max={72} value={settings.sessionHours} onChange={(e) => setSettings({ ...settings, sessionHours: Number(e.target.value) })} />
              </Field>
              <Field label={t("s.defaultLang")} hint={t("s.defaultLangHint")}>
                <Select value={settings.defaultLanguage} onChange={(e) => setSettings({ ...settings, defaultLanguage: e.target.value as Lang })}>
                  <option value="en">English</option>
                  <option value="ur">اردو</option>
                </Select>
              </Field>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={t("s.systemStatus")}>
            <div className="space-y-2 text-sm text-slate-600">
              <div className="flex items-center justify-between"><span>{t("s.product")}</span><b>Paradise VoteRoll v{version}</b></div>
              <div className="flex items-center justify-between">
                <span>{t("s.nadraIntegration")}</span>
                {nadraMode === "live"
                  ? <Badge tone="green"><ShieldCheck className="h-3 w-3" /> {t("vr.liveNadra")}</Badge>
                  : <Badge tone="blue"><ShieldAlert className="h-3 w-3" /> {t("vr.offlineValid")}</Badge>}
              </div>
              <p className="text-[11px] text-slate-400">{t("s.nadraNote")}</p>
            </div>
          </Card>
          <Can menu="settings" flag="export">
            <Card title={t("s.backupTitle")}>
              <p className="mb-3 text-sm text-slate-600">{t("s.backupDesc")}</p>
              <Button variant="gold" onClick={() => { window.location.href = "/api/backup"; }}>
                <Download className="h-4 w-4" /> {t("s.downloadBackup")}
              </Button>
            </Card>
          </Can>
        </div>
      </div>
    </div>
  );
}

/* ── Self-service account page ─────────────────────────────────────────── */

export function AccountClient() {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const submit = async () => {
    setError("");
    setNotice("");
    if (next !== confirm) return setError(t("app.confirmPwd") + " ≠ " + t("app.newPwd"));
    setBusy(true);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current, next }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) return setError(data.error ?? t("c.saveFailed"));
    setNotice(t("app.pwdChanged"));
    setCurrent(""); setNext(""); setConfirm("");
  };

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={t("app.myAccount")} subtitle={t("app.accountSub")} />
      <Card title={<span className="inline-flex items-center gap-2"><KeyRound className="h-4 w-4 text-gold-500" /> {t("app.changePassword")}</span>}>
        <div className="grid gap-3">
          {error && <ErrorNote>{error}</ErrorNote>}
          {notice && <SuccessNote>{notice}</SuccessNote>}
          <Field label={t("app.currentPwd")} required><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" /></Field>
          <Field label={t("app.newPwd")} required hint={t("app.pwdPolicy")}><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></Field>
          <Field label={t("app.confirmPwd")} required><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
          <Button onClick={submit} loading={busy} disabled={!current || !next || !confirm}>{t("app.updatePwd")}</Button>
        </div>
      </Card>
    </div>
  );
}
