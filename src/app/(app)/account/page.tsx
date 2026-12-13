import { pageGuard } from "@/lib/auth";
import { AccountClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  await pageGuard();
  return <AccountClient />;
}
