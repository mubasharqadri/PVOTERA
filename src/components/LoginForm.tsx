"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LogIn, LockKeyhole, Languages } from "lucide-react";
import { Button, Input, Field, ErrorNote } from "@/components/ui";
import { useI18n } from "@/components/lang";

export function LangToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "en" ? "ur" : "en")}
      className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-brand-400 hover:text-brand-700"
      aria-label={t("c.language")}
    >
      <Languages className="h-4 w-4 text-gold-500" />
      {lang === "en" ? "اردو" : "English"}
    </button>
  );
}

export default function LoginForm() {
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      window.location.href = "/dashboard";
    } catch {
      setError(t("c.networkError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label={t("app.username")} required>
        <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" autoComplete="username" autoFocus required />
      </Field>
      <Field label={t("app.password")} required>
        <div className="relative">
          <Input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required className="pe-10" />
          <button type="button" onClick={() => setShow(!show)} className="absolute end-2 top-2 rounded p-1 text-slate-400 hover:text-slate-600" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </Field>
      <Button type="submit" loading={busy} className="w-full">
        <LogIn className="h-4 w-4" /> {t("app.signInSecure")}
      </Button>
      <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-brand-800">
        <div className="mb-1 flex items-center gap-1.5 font-bold"><LockKeyhole className="h-3.5 w-3.5 text-gold-500" /> {t("app.firstRun")}</div>
        <div>{t("app.username")} <code className="rounded bg-white px-1.5 py-0.5 font-mono">admin</code> · {t("app.password")} <code className="rounded bg-white px-1.5 py-0.5 font-mono">Admin@123</code></div>
        <div className="mt-1 text-brand-600">{t("app.changePwdHint")}</div>
      </div>
    </form>
  );
}
