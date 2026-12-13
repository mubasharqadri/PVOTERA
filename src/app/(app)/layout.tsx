import type { ReactNode } from "react";
import { ensureBootstrap } from "@/lib/bootstrap";
import { pageGuard } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLang } from "@/lib/lang";
import AppShell from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  try {
    await ensureBootstrap();
  } catch {
    // Schema not migrated yet; login page surfaces the migration instruction.
  }
  const { user, perms } = await pageGuard();
  const settings = await getSettings();
  const lang = await getLang();
  return (
    <AppShell user={user} perms={perms} orgName={settings.orgName} lang={lang}>
      {children}
    </AppShell>
  );
}
