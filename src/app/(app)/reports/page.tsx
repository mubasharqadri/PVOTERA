import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, Printer, FileSpreadsheet } from "lucide-react";
import { pageGuard } from "@/lib/auth";
import { hasPerm, firstAllowedHref } from "@/lib/menus";
import { REPORT_LIST } from "@/lib/reports";
import { getLang } from "@/lib/lang";
import { t } from "@/lib/i18n";
import { PageHeader, Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { perms } = await pageGuard();
  const lang = await getLang();
  const available = REPORT_LIST.filter((r) => hasPerm(perms, r.menuKey, "view"));
  if (available.length === 0) redirect(firstAllowedHref(perms));

  return (
    <div>
      <PageHeader title={t(lang, "r.centerTitle")} subtitle={t(lang, "r.centerSub")} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {available.map((r) => (
          <Link
            key={r.type}
            href={`/reports/${r.type}`}
            className="fade-up group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white">
                <FileText className="h-5 w-5" />
              </span>
              <Badge tone="slate">A4 {t(lang, r.orientation === "portrait" ? "c.portrait" : "c.landscape")}</Badge>
            </div>
            <h3 className="mt-3 text-sm font-extrabold text-brand-900">{lang === "ur" ? r.titleUr : r.title}</h3>
            <p className="mt-1 min-h-[36px] text-xs leading-5 text-slate-500">{lang === "ur" ? r.descUr : r.desc}</p>
            <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
              <span className="flex items-center gap-1"><Printer className="h-3.5 w-3.5 text-gold-500" /> {t(lang, "c.pdf")}</span>
              <span className="flex items-center gap-1"><FileSpreadsheet className="h-3.5 w-3.5 text-brand-500" /> {t(lang, "c.excel")}</span>
              <span className="flex items-center gap-1"><FileText className="h-3.5 w-3.5 text-sky-500" /> {t(lang, "c.csv")}</span>
              <span>· {t(lang, "c.page")} n {t(lang, "c.of")} N</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
