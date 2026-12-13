import { cookies } from "next/headers";
import { getSettings } from "@/lib/settings";
import type { Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";

/**
 * Resolve the active language: explicit browser preference (cookie set by the
 * language switcher) → organization default (Settings) → English.
 */
export async function getLang(): Promise<Lang> {
  const store = await cookies();
  const c = store.get(LANG_COOKIE)?.value;
  if (c === "ur" || c === "en") return c;
  const settings = await getSettings();
  return settings.defaultLanguage;
}
