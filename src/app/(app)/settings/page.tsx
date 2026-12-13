import { pageGuard } from "@/lib/auth";
import SettingsClient from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await pageGuard("settings");
  return <SettingsClient />;
}
