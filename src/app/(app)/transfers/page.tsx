import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import TransfersClient from "@/components/TransfersClient";

export const dynamic = "force-dynamic";

export default async function TransfersPage() {
  await pageGuard("transfers");
  const rows = await db.select().from(constituencies).orderBy(constituencies.code);
  return <TransfersClient constituencies={rows} />;
}
