import { pageGuard } from "@/lib/auth";
import BiometricsClient from "@/components/BiometricsClient";

export const dynamic = "force-dynamic";

export default async function BiometricsPage() {
  await pageGuard("biometrics");
  return <BiometricsClient />;
}
