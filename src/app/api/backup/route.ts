import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, roles, rolePermissions, constituencies, voters, familyMembers, voteTransfers, auditLogs, appSettings } from "@/db/schema";
import { apiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

/** Full logical JSON backup (restore procedure documented in TECHNICAL docs). */
export async function GET() {
  const auth = await apiAuth("settings", "export");
  if (auth instanceof NextResponse) return auth;
  const [roleRows, permRows, userRows, constRows, voterRows, familyRows, transferRows, auditRows, settingRows] = await Promise.all([
    db.select().from(roles),
    db.select().from(rolePermissions),
    db.select({ id: users.id, username: users.username, fullName: users.fullName, email: users.email, roleId: users.roleId, isActive: users.isActive, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt }).from(users),
    db.select().from(constituencies),
    db.select().from(voters),
    db.select().from(familyMembers),
    db.select().from(voteTransfers),
    db.select().from(auditLogs),
    db.select().from(appSettings),
  ]);
  await logAudit({
    userId: auth.user.userId,
    username: auth.user.username,
    action: "BACKUP",
    entity: "system",
    details: { voters: voterRows.length, users: userRows.length, auditEntries: auditRows.length },
  });
  const payload = {
    product: "Paradise VoteRoll",
    version: "1.1.0",
    exportedAt: new Date().toISOString(),
    exportedBy: `${auth.user.fullName} (${auth.user.username})`,
    note: "Password hashes are intentionally excluded. Images are included as data URLs.",
    tables: {
      roles: roleRows, rolePermissions: permRows, users: userRows, constituencies: constRows,
      voters: voterRows, familyMembers: familyRows, voteTransfers: transferRows, auditLogs: auditRows, appSettings: settingRows,
    },
  };
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return new NextResponse(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="paradise-voteroll-backup-${stamp}.json"`,
    },
  });
}
