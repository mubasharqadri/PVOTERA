import { pageGuard } from "@/lib/auth";
import ImportExportClient from "@/components/ImportExportClient";

export const dynamic = "force-dynamic";

export default async function ImportExportPage() {
  await pageGuard("import-export");
  return <ImportExportClient />;
}
