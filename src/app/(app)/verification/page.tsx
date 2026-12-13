import { pageGuard } from "@/lib/auth";
import { nadraMode } from "@/lib/nadra";
import { getSettings } from "@/lib/settings";
import VerificationClient from "@/components/VerificationClient";

export const dynamic = "force-dynamic";

export default async function VerificationPage() {
  await pageGuard("verification");
  const settings = await getSettings();
  return <VerificationClient nadraMode={nadraMode()} warnDays={settings.cnicWarnDays} />;
}
