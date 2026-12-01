import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";

// Bu dosyadaki işlemler yalnız yönetici içindir; çağıran sunucu işlemi requireRole("/yonetim") ile başlar (#62).

export type PendingSpace = {
  id: string;
  title: string;
  type: (typeof spaces.type.enumValues)[number];
  city: string;
  district: string;
  ownerName: string;
  createdAt: Date;
};

export async function listPendingSpaces(): Promise<PendingSpace[]> {
  return db
    .select({
      id: spaces.id,
      title: spaces.title,
      type: spaces.type,
      city: spaces.city,
      district: spaces.district,
      ownerName: users.displayName,
      createdAt: spaces.createdAt,
    })
    .from(spaces)
    .innerJoin(users, eq(users.id, spaces.ownerId))
    .where(eq(spaces.status, "pending"))
    .orderBy(asc(spaces.createdAt));
}

export type ReviewResult =
  | { status: "done" }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "not_pending" };

/** Bekleyen alanı onaylar ya da gerekçeyle reddeder; kararı veren ve zamanı kaydedilir. */
export async function reviewSpace(
  adminId: string,
  spaceId: string,
  decision: "approve" | "reject",
  reason = "",
): Promise<ReviewResult> {
  const rejectionReason = reason.trim();
  if (decision === "reject") {
    if (!rejectionReason)
      return {
        status: "invalid",
        errors: { reason: "Gerekçeyi yaz; alan sahibi görecek." },
      };
    if (rejectionReason.length > 300)
      return {
        status: "invalid",
        errors: { reason: "Gerekçe en fazla 300 karakter." },
      };
  }
  const updated = await db
    .update(spaces)
    .set({
      status: decision === "approve" ? "active" : "rejected",
      rejectionReason: decision === "reject" ? rejectionReason : null,
      reviewedAt: new Date(),
      reviewedBy: adminId,
    })
    // Yalnız hâlâ bekleyen alan: iki yönetici aynı anda karar verirse ikincisi değiştirmez.
    .where(and(eq(spaces.id, spaceId), eq(spaces.status, "pending")))
    .returning({ id: spaces.id });
  return updated.length ? { status: "done" } : { status: "not_pending" };
}
