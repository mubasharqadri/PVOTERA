import { redirect } from "next/navigation";
import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import { hasPerm, firstAllowedHref } from "@/lib/menus";
import { getLang } from "@/lib/lang";
import { t } from "@/lib/i18n";
import { PageHeader } from "@/components/ui";
import VoterForm from "@/components/VoterForm";

export const dynamic = "force-dynamic";

export default async function NewVoterPage() {
  const { perms } = await pageGuard("voters");
  if (!hasPerm(perms, "voters", "add")) redirect(firstAllowedHref(perms));
  const lang = await getLang();
  const rows = await db.select().from(constituencies).orderBy(constituencies.code);
  return (
    <div>
      <PageHeader title={t(lang, "vr.registerNew")} subtitle={t(lang, "vr.newSub")} />
      <VoterForm mode="create" constituencies={rows} />
    </div>
  );
}
