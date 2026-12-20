import type { ModOp } from "../mod-form";

interface Who { status: string; role: string | null; platform: boolean; closedAt?: Date | null }
interface Mod { role: string | null; platform: boolean }

/** What this moderator may do to this account's status. The server checks it all again. */
export function statusOps(u: Who, mod: Mod): ModOp[] {
  if (u.closedAt || u.platform || (u.role && !mod.platform)) return [];
  return u.status === "active"
    ? [{ op: "user:restrict", label: "Restrict" }, { op: "user:suspend", label: "Suspend", tone: "danger" }]
    : [{ op: "user:reinstate", label: "Reinstate" }, ...(u.status === "restricted" ? [{ op: "user:suspend", label: "Suspend", tone: "danger" } as ModOp] : [])];
}

/** Role changes: an admin runs the team at their college, the platform admin also picks college admins. */
export function roleOps(u: Who, mod: Mod): ModOp[] {
  if (mod.role !== "admin" || u.platform || (u.role === "admin" && !mod.platform)) return [];
  const ops: ModOp[] = [];
  if (u.status === "active" && u.role !== "moderator") ops.push({ op: "role:moderator", label: "Make moderator" });
  if (u.status === "active" && mod.platform && u.role !== "admin") ops.push({ op: "role:admin", label: "Make college admin" });
  if (u.role) ops.push({ op: "role:none", label: `Remove ${u.role}`, tone: "danger" });
  return ops;
}
