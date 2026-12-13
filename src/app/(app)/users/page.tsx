import { pageGuard } from "@/lib/auth";
import UsersClient from "@/components/UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  await pageGuard("users");
  return <UsersClient />;
}
