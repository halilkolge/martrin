import { and, desc, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/db/client";
import { adminUserActions } from "@/db/schema/admin";
import { sessions } from "@/db/schema/auth";
import { users } from "@/db/schema/users";
import { ROLES, type Role } from "@/lib/permissions";
import { UUID_PATTERN } from "@/server/spaces/get-by-id";

// Kullanıcı yönetimi (#135). Yalnız yönetici içindir; çağıran sunucu işlemi
// requireRole("/yonetim") ile başlar.

export type AdminUserRow = {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  suspendedAt: Date | null;
  createdAt: Date;
};

const isRole = (value: string): value is Role =>
  (ROLES as readonly string[]).includes(value);

/** E-posta ya da ada göre arar, role göre süzer; en yeni önce. */
export async function listUsers(
  filter: { q?: string; role?: string } = {},
): Promise<AdminUserRow[]> {
  const conditions: SQL[] = [];
  const q = filter.q?.trim();
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const match = or(
      ilike(users.email, pattern),
      ilike(users.displayName, pattern),
    );
    if (match) conditions.push(match);
  }
  if (filter.role && isRole(filter.role))
    conditions.push(eq(users.role, filter.role));
  // shortcut: sayfalama yok, en yeni 50 kullanıcı; kullanıcı sayısı artınca sayfalama eklenir.
  return db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      suspendedAt: users.suspendedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(...conditions))
    .orderBy(desc(users.createdAt))
    .limit(50);
}

export type UserActionResult =
  "done" | "unchanged" | "self" | "last_admin" | "not_found" | "invalid";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Aktif yöneticileri ve hedef kullanıcıyı kilitler: aynı anda iki yöneticinin birbirini
 * düşürüp platformu yöneticisiz bırakması engellenir.
 */
async function lockTarget(tx: Tx, userId: string) {
  const admins = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "admin"), isNull(users.suspendedAt)))
    .for("update");
  const [target] = await tx
    .select({ role: users.role, suspendedAt: users.suspendedAt })
    .from(users)
    .where(eq(users.id, userId))
    .for("update");
  const isLastAdmin =
    target?.role === "admin" && !target.suspendedAt && admins.length <= 1;
  return { target, isLastAdmin };
}

export async function changeRole(
  adminId: string,
  userId: string,
  role: string,
): Promise<UserActionResult> {
  if (!isRole(role) || !UUID_PATTERN.test(userId)) return "invalid";
  if (adminId === userId) return "self";
  return db.transaction(async (tx) => {
    const { target, isLastAdmin } = await lockTarget(tx, userId);
    if (!target) return "not_found";
    if (target.role === role) return "unchanged";
    if (isLastAdmin) return "last_admin";
    await tx.update(users).set({ role }).where(eq(users.id, userId));
    await tx.insert(adminUserActions).values({
      userId,
      adminId,
      action: "role",
      fromValue: target.role,
      toValue: role,
    });
    return "done";
  });
}

/** Askıya alır (bütün oturumları kapatır) ya da askıdan çıkarır. */
export async function setSuspended(
  adminId: string,
  userId: string,
  suspend: boolean,
): Promise<UserActionResult> {
  if (!UUID_PATTERN.test(userId)) return "invalid";
  if (adminId === userId) return "self";
  return db.transaction(async (tx) => {
    const { target, isLastAdmin } = await lockTarget(tx, userId);
    if (!target) return "not_found";
    if (suspend === Boolean(target.suspendedAt)) return "unchanged";
    if (suspend && isLastAdmin) return "last_admin";
    await tx
      .update(users)
      .set({ suspendedAt: suspend ? new Date() : null })
      .where(eq(users.id, userId));
    if (suspend) await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.insert(adminUserActions).values({
      userId,
      adminId,
      action: suspend ? "suspend" : "unsuspend",
    });
    return "done";
  });
}

export type UserActionLog = {
  id: string;
  userEmail: string;
  adminName: string | null;
  action: "role" | "suspend" | "unsuspend";
  fromValue: string | null;
  toValue: string | null;
  createdAt: Date;
};

export async function listUserActions(limit = 20): Promise<UserActionLog[]> {
  const admin = alias(users, "admin");
  return db
    .select({
      id: adminUserActions.id,
      userEmail: users.email,
      adminName: admin.displayName,
      action: adminUserActions.action,
      fromValue: adminUserActions.fromValue,
      toValue: adminUserActions.toValue,
      createdAt: adminUserActions.createdAt,
    })
    .from(adminUserActions)
    .innerJoin(users, eq(users.id, adminUserActions.userId))
    .leftJoin(admin, eq(admin.id, adminUserActions.adminId))
    .orderBy(desc(adminUserActions.createdAt))
    .limit(limit);
}
