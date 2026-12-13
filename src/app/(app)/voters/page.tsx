import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import VotersClient from "@/components/VotersClient";

export const dynamic = "force-dynamic";

export default async function VotersPage() {
  await pageGuard("voters");
  const rows = await db.select().from(constituencies).orderBy(constituencies.code);
  return <VotersClient constituencies={rows} />;
}
