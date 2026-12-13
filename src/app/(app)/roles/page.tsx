import { pageGuard } from "@/lib/auth";
import RolesClient from "@/components/RolesClient";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  await pageGuard("roles");
  return <RolesClient />;
}
