import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import { hasPerm, firstAllowedHref } from "@/lib/menus";
import { getVoterDetail } from "@/lib/voters";
import { getLang } from "@/lib/lang";
import { t } from "@/lib/i18n";
import { PageHeader } from "@/components/ui";
import VoterForm from "@/components/VoterForm";

export const dynamic = "force-dynamic";

export default async function EditVoterPage({ params }: { params: Promise<{ id: string }> }) {
  const { perms } = await pageGuard("voters");
  if (!hasPerm(perms, "voters", "edit")) redirect(firstAllowedHref(perms));
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const detail = await getVoterDetail(id);
  if (!detail) notFound();
  const lang = await getLang();
  const rows = await db.select().from(constituencies).orderBy(constituencies.code);
  return (
    <div>
      <PageHeader title={`${t(lang, "c.edit")} — ${detail.voter.fullName}`} subtitle={`${detail.voter.voterNo} · ${t(lang, "vr.editSub")}`} />
      <VoterForm mode="edit" initial={detail} constituencies={rows} />
    </div>
  );
}
