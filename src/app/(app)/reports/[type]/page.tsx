import { notFound } from "next/navigation";
import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import { hasPerm } from "@/lib/menus";
import { REPORT_DEFS } from "@/lib/reports";
import ReportViewer from "@/components/ReportViewer";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const def = REPORT_DEFS[type];
  if (!def || type === "profile") notFound();
  const { perms } = await pageGuard(def.menuKey);
  const rows = await db.select().from(constituencies).orderBy(constituencies.code);
  return (
    <ReportViewer
      meta={{ type: def.type, menuKey: def.menuKey, title: def.title, titleUr: def.titleUr, desc: def.desc, descUr: def.descUr, orientation: def.orientation, filters: def.filters }}
      constituencies={rows}
      canPrint={hasPerm(perms, def.menuKey, "print")}
      canExport={hasPerm(perms, def.menuKey, "export")}
    />
  );
}
