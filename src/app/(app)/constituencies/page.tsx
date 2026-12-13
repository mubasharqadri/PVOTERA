import { pageGuard } from "@/lib/auth";
import ConstituenciesClient from "@/components/ConstituenciesClient";

export const dynamic = "force-dynamic";

export default async function ConstituenciesPage() {
  await pageGuard("constituencies");
  return <ConstituenciesClient />;
}
