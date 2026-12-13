import { redirect } from "next/navigation";
import { ShieldCheck, Fingerprint, FileText, ScrollText } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import { t } from "@/lib/i18n";
import { LangProvider } from "@/components/lang";
import LoginForm, { LangToggle } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");
  const lang = await getLang();

  const features = [
    { icon: <ShieldCheck className="h-4 w-4" />, text: t(lang, "app.feat1") },
    { icon: <Fingerprint className="h-4 w-4" />, text: t(lang, "app.feat2") },
    { icon: <FileText className="h-4 w-4" />, text: t(lang, "app.feat3") },
    { icon: <ScrollText className="h-4 w-4" />, text: t(lang, "app.feat4") },
  ];

  return (
    <LangProvider lang={lang}>
      <div className="flex min-h-screen">
        {/* Brand panel */}
        <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-brand-950 p-10 lg:flex">
          <div className="absolute -end-24 -top-24 h-96 w-96 rounded-full bg-brand-800/40 blur-3xl" />
          <div className="absolute -bottom-32 -start-16 h-96 w-96 rounded-full bg-gold-500/10 blur-3xl" />
          <div className="relative flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="Paradise VoteRoll" className="h-12 w-12 rounded-xl" />
            <div>
              <div className="text-xl font-extrabold tracking-tight text-white">{t(lang, "app.name")}</div>
              <div className="text-[11px] uppercase tracking-[0.25em] text-gold-400">{t(lang, "app.tagline")}</div>
            </div>
          </div>
          <div className="relative max-w-md">
            <h1 className="text-3xl font-extrabold leading-tight text-white">
              {t(lang, "app.hero1")} <span className="text-gold-400">{t(lang, "app.hero2")}</span>
            </h1>
            <p className="mt-3 text-sm leading-6 text-brand-200">{t(lang, "app.heroDesc")}</p>
            <ul className="mt-6 space-y-2.5">
              {features.map((f, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm text-brand-100">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-800 text-gold-400">{f.icon}</span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-[11px] text-brand-400">{t(lang, "app.restricted")}</p>
        </div>

        {/* Form panel */}
        <div className="flex flex-1 items-center justify-center bg-slate-100 p-6">
          <div className="w-full max-w-md">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 lg:hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.svg" alt="Paradise VoteRoll" className="h-11 w-11 rounded-xl" />
                <div>
                  <div className="text-lg font-extrabold text-brand-900">{t(lang, "app.name")}</div>
                  <div className="text-[10px] uppercase tracking-[0.25em] text-gold-600">{t(lang, "app.tagline")}</div>
                </div>
              </div>
              <div className="ms-auto"><LangToggle /></div>
            </div>
            <div className="fade-up rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
              <h2 className="text-xl font-extrabold text-brand-900">{t(lang, "app.signIn")}</h2>
              <p className="mb-6 mt-1 text-sm text-slate-500">{t(lang, "app.signInSub")}</p>
              <LoginForm />
            </div>
            <p className="mt-4 text-center text-[11px] text-slate-400">
              {t(lang, "app.name")} v1.1.0 · {t(lang, "app.sessionNote")}
            </p>
          </div>
        </div>
      </div>
    </LangProvider>
  );
}
