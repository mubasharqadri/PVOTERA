import { pageGuard } from "@/lib/auth";
import AuditClient from "@/components/AuditClient";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  await pageGuard("audit");
  return <AuditClient />;
}
