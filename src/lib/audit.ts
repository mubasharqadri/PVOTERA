import { headers } from "next/headers";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export interface AuditEntry {
  userId?: number | null;
  username?: string;
  action: string;
  entity?: string;
  entityId?: string | number;
  details?: unknown;
}

/**
 * Append-only audit trail. Never throws — a logging failure must not break
 * the business operation, but is surfaced on the server console.
 */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    let ip = "";
    try {
      const h = await headers();
      ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
    } catch {
      ip = "";
    }
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      username: entry.username ?? "system",
      action: entry.action,
      entity: entry.entity ?? "",
      entityId: entry.entityId === undefined ? "" : String(entry.entityId),
      details: entry.details ?? null,
      ip,
    });
  } catch (err) {
    console.error("[audit] failed to record entry", entry.action, err);
  }
}

/** Field-level before/after diff for UPDATE audit records. */
export function diffRecords(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Record<string, { before: unknown; after: unknown }> {
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  const imageKeys = new Set(["photo", "faceImage", "thumbImage"]);
  for (const key of Object.keys(after)) {
    const b = before[key];
    const a = after[key];
    if (imageKeys.has(key)) {
      if (Boolean(b) !== Boolean(a) || (a && b !== a)) {
        changes[key] = { before: b ? "[image set]" : "[empty]", after: a ? "[image updated]" : "[removed]" };
      }
      continue;
    }
    const bs = b instanceof Date ? b.toISOString() : (b ?? null);
    const as = a instanceof Date ? a.toISOString() : (a ?? null);
    if (JSON.stringify(bs) !== JSON.stringify(as)) {
      changes[key] = { before: bs, after: as };
    }
  }
  return changes;
}
