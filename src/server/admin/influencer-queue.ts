import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerProfiles, users } from "@/db/schema/users";

import { listProofs } from "@/server/influencers/follower-proofs";

import { reasonError, type ReviewResult } from "./space-queue";

// Yalnız yönetici içindir; çağıran sunucu işlemi requireRole("/yonetim") ile başlar (#124).

export type PendingInfluencer = {
  id: string;
  handle: string;
  displayName: string;
  city: string;
  niche: string;
  createdAt: Date;
  /** Takipçi beyanı ekran görüntüleri (#138). */
  proofs: { id: string; platform: string }[];
};

export async function listPendingInfluencers(): Promise<PendingInfluencer[]> {
  const rows = await db
    .select({
      id: influencerProfiles.id,
      userId: influencerProfiles.userId,
      handle: influencerProfiles.handle,
      displayName: users.displayName,
      city: influencerProfiles.city,
      niche: influencerProfiles.niche,
      createdAt: influencerProfiles.createdAt,
    })
    .from(influencerProfiles)
    .innerJoin(users, eq(users.id, influencerProfiles.userId))
    .where(eq(influencerProfiles.status, "pending"))
    .orderBy(asc(influencerProfiles.createdAt));
  const proofs = await listProofs(rows.map((row) => row.userId));
  return rows.map(({ userId, ...row }) => ({
    ...row,
    proofs: proofs
      .filter((proof) => proof.userId === userId)
      .map(({ id, platform }) => ({ id, platform })),
  }));
}

/** Bekleyen influencer profilini onaylar ya da gerekçeyle reddeder. */
export async function reviewInfluencer(
  adminId: string,
  profileId: string,
  decision: "approve" | "reject",
  reason = "",
): Promise<ReviewResult> {
  const rejectionReason = reason.trim();
  const invalid = reasonError(decision, rejectionReason, "influencer");
  if (invalid) return invalid;
  const updated = await db
    .update(influencerProfiles)
    .set({
      status: decision === "approve" ? "approved" : "rejected",
      rejectionReason: decision === "reject" ? rejectionReason : null,
      reviewedAt: new Date(),
      reviewedBy: adminId,
    })
    // Yalnız hâlâ bekleyen profil: aynı anda verilen ikinci karar değiştirmez.
    .where(
      and(
        eq(influencerProfiles.id, profileId),
        eq(influencerProfiles.status, "pending"),
      ),
    )
    .returning({ id: influencerProfiles.id });
  return updated.length ? { status: "done" } : { status: "not_pending" };
}
