import { pageGuard } from "@/lib/auth";
import DocsClient from "@/components/DocsClient";

export const dynamic = "force-dynamic";

export default async function DocsPage() {
  await pageGuard("docs");
  return <DocsClient />;
}
