import Link from "next/link";
import { Users, HeartPulse, Plane, Accessibility, ShieldAlert, ArrowLeftRight, ScanFace, Fingerprint, Plus, FileText, ShieldCheck, Activity } from "lucide-react";
import { pageGuard } from "@/lib/auth";
import { hasPerm } from "@/lib/menus";
import { getSettings } from "@/lib/settings";
import { getLang } from "@/lib/lang";
import { t } from "@/lib/i18n";
import { dashboardData } from "@/lib/voters";
import { fmtDateTime } from "@/lib/cnic";
import { StatCard, Card, Badge, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { perms } = await pageGuard("dashboard");
  const lang = await getLang();
  const settings = await getSettings();
  const d = await dashboardData(settings.cnicWarnDays);
  const maxConst = Math.max(1, ...d.byConstituency.map((c) => c.count));
  const male = d.genderRows.find((g) => g.gender === "Male")?.count ?? 0;
  const female = d.genderRows.find((g) => g.gender === "Female")?.count ?? 0;
  const other = d.total - male - female;
  const pct = (n: number) => (d.total ? Math.round((n / d.total) * 100) : 0);

  return (
    <div>
      <PageHeader
        title={t(lang, "d.title")}
        subtitle={t(lang, "d.sub")}
        actions={
          <>
            {hasPerm(perms, "voters", "add") && (
              <Link href="/voters/new" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-800">
                <Plus className="h-4 w-4" /> {t(lang, "vr.register")}
              </Link>
            )}
            {hasPerm(perms, "rpt-roll", "view") && (
              <Link href="/reports/roll" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
                <FileText className="h-4 w-4" /> {t(lang, "r.roll.title")}
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t(lang, "d.totalVoters")} value={d.total.toLocaleString()} sub={`${d.active.toLocaleString()} ${t(lang, "d.activeOnRolls")}`} icon={<Users className="h-4 w-4" />} />
        <StatCard label={t(lang, "c.deceased")} value={d.deceased.toLocaleString()} sub={t(lang, "d.removedFromRolls")} icon={<HeartPulse className="h-4 w-4" />} tone="rose" />
        <StatCard label={t(lang, "d.overseas")} value={d.abroad.toLocaleString()} sub={t(lang, "d.outsidePakistan")} icon={<Plane className="h-4 w-4" />} tone="sky" />
        <StatCard label={t(lang, "d.disability")} value={d.disability.toLocaleString()} sub={t(lang, "d.priorityAssist")} icon={<Accessibility className="h-4 w-4" />} tone="gold" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/verification" className="group">
          <StatCard label={t(lang, "d.cnicExpired")} value={d.expired.toLocaleString()} sub={t(lang, "d.renewalRequired")} icon={<ShieldAlert className="h-4 w-4" />} tone="rose" />
        </Link>
        <Link href="/reports/cnic" className="group">
          <StatCard label={t(lang, "d.expiringSoon")} value={d.expiring.toLocaleString()} sub={t(lang, "d.withinDays", { n: settings.cnicWarnDays })} icon={<ShieldAlert className="h-4 w-4" />} tone="gold" />
        </Link>
        <Link href="/verification" className="group">
          <StatCard label={t(lang, "d.nadraUnverified")} value={d.unverified.toLocaleString()} sub={t(lang, "d.awaitingVerification")} icon={<ShieldCheck className="h-4 w-4" />} tone="slate" />
        </Link>
        <Link href="/transfers" className="group">
          <StatCard label={t(lang, "d.pendingTransfers")} value={d.pending.toLocaleString()} sub={t(lang, "d.awaitingDecision")} icon={<ArrowLeftRight className="h-4 w-4" />} tone="sky" />
        </Link>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title={t(lang, "d.byConstituency")} className="xl:col-span-2">
          {d.byConstituency.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">{t(lang, "d.noConstituencies")}</p>
          ) : (
            <div className="space-y-2.5">
              {d.byConstituency.map((c) => (
                <div key={c.code} className="flex items-center gap-3">
                  <span className="w-16 shrink-0 font-mono text-xs font-bold text-brand-800">{c.code}</span>
                  <div className="h-5 flex-1 overflow-hidden rounded-md bg-slate-100">
                    <div
                      className="flex h-full items-center rounded-md bg-gradient-to-r from-brand-700 to-brand-500 ps-2 text-[10px] font-bold text-white transition-all"
                      style={{ width: `${Math.max(4, (c.count / maxConst) * 100)}%` }}
                    >
                      {c.count}
                    </div>
                  </div>
                  <span className="hidden w-40 truncate text-xs text-slate-400 sm:block">{c.name}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t(lang, "d.genderComposition")}</span>
              <span>{male} {t(lang, "c.male")} · {female} {t(lang, "c.female")}{other > 0 ? ` · ${other} ${t(lang, "c.other")}` : ""}</span>
            </div>
            <div className="flex h-4 overflow-hidden rounded-full bg-slate-100">
              <div className="bg-brand-600" style={{ width: `${pct(male)}%` }} title={`${t(lang, "c.male")} ${pct(male)}%`} />
              <div className="bg-gold-400" style={{ width: `${pct(female)}%` }} title={`${t(lang, "c.female")} ${pct(female)}%`} />
              <div className="bg-slate-400" style={{ width: `${pct(other)}%` }} title={`${t(lang, "c.other")} ${pct(other)}%`} />
            </div>
            <div className="mt-2 flex gap-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-brand-600" /> {t(lang, "c.male")} {pct(male)}%</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-gold-400" /> {t(lang, "c.female")} {pct(female)}%</span>
              {other > 0 && <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> {t(lang, "c.other")} {pct(other)}%</span>}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={t(lang, "d.biometricCoverage")}>
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1"><ScanFace className="h-3.5 w-3.5 text-brand-600" /> {t(lang, "d.faceEnrolled")}</span>
                  <span>{d.face}/{d.total}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${pct(d.face)}%` }} /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1"><Fingerprint className="h-3.5 w-3.5 text-gold-500" /> {t(lang, "d.thumbEnrolled")}</span>
                  <span>{d.thumb}/{d.total}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gold-400" style={{ width: `${pct(d.thumb)}%` }} /></div>
              </div>
            </div>
          </Card>
          <Card title={<span className="flex items-center gap-1.5"><Activity className="h-4 w-4 text-gold-500" /> {t(lang, "d.recentActivity")}</span>}>
            <ul className="space-y-2">
              {d.recent.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <Badge tone={a.action.includes("DELETE") || a.action.includes("FAILED") ? "red" : a.action.includes("CREATE") || a.action === "LOGIN" ? "green" : "slate"}>{a.action}</Badge>
                    <span className="ms-1.5 text-slate-500">{a.username}</span>
                  </div>
                  <span className="whitespace-nowrap text-[10px] text-slate-400">{fmtDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
            {hasPerm(perms, "audit", "view") && (
              <Link href="/audit" className="mt-3 block text-center text-xs font-bold text-brand-700 hover:underline">{t(lang, "d.openAudit")}</Link>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
