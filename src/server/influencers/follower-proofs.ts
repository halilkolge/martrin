import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerPlatforms } from "@/db/schema/influencers";
import { followerProofs } from "@/db/schema/proofs-media";
import { socialConnections } from "@/db/schema/social";
import { influencerProfiles } from "@/db/schema/users";
import { checkProof } from "@/lib/follower-proof";
import { SOCIAL_PLATFORMS, type Platform } from "@/lib/search-params";
import { UUID_PATTERN } from "@/server/spaces/get-by-id";

// Takipçi beyanı ekran görüntüleri (#138). Yalnız sahibi ve yönetici okur; herkese açık adres yok.

type Viewer = { id: string; role: string };

export type ProofSummary = {
  id: string;
  platform: Platform;
  sizeBytes: number;
};

const isPlatform = (value: string): value is Platform =>
  (SOCIAL_PLATFORMS as readonly string[]).includes(value);

/** Kanıt yüklenebilecek platformlar: profilde olan ama API ile bağlı olmayanlar. */
export async function proofPlatforms(userId: string): Promise<Platform[]> {
  const [platformRows, connected] = await Promise.all([
    db
      .select({ platform: influencerPlatforms.platform })
      .from(influencerPlatforms)
      .innerJoin(
        influencerProfiles,
        eq(influencerProfiles.id, influencerPlatforms.profileId),
      )
      .where(eq(influencerProfiles.userId, userId)),
    db
      .select({ platform: socialConnections.platform })
      .from(socialConnections)
      .where(eq(socialConnections.userId, userId)),
  ]);
  const linked = new Set<string>(connected.map((row) => row.platform));
  return platformRows
    .map((row) => row.platform)
    .filter((platform) => !linked.has(platform));
}

export async function listProofs(userIds: string[]) {
  if (!userIds.length) return [];
  return db
    .select({
      id: followerProofs.id,
      userId: followerProofs.userId,
      platform: followerProofs.platform,
      sizeBytes: followerProofs.sizeBytes,
    })
    .from(followerProofs)
    .where(inArray(followerProofs.userId, userIds))
    .orderBy(asc(followerProofs.platform));
}

export type SaveProofResult =
  { status: "saved"; id: string } | { error: string };

export async function saveProof(
  viewer: Viewer,
  platform: string,
  bytes: Buffer,
): Promise<SaveProofResult> {
  if (viewer.role !== "influencer")
    return { error: "Bu işlem yalnız influencer hesapları içindir." };
  if (
    !isPlatform(platform) ||
    !(await proofPlatforms(viewer.id)).includes(platform)
  )
    return {
      error:
        "Önce platformu profiline ekleyip kaydet. API ile bağlı hesaplar için kanıt gerekmez.",
    };
  const check = checkProof(bytes);
  if (!check.ok) return { error: check.error };
  const values = {
    contentType: check.contentType,
    sizeBytes: bytes.length,
    data: bytes,
    createdAt: new Date(),
  };
  const [row] = await db
    .insert(followerProofs)
    .values({ userId: viewer.id, platform, ...values })
    .onConflictDoUpdate({
      target: [followerProofs.userId, followerProofs.platform],
      set: values,
    })
    .returning({ id: followerProofs.id });
  if (!row) throw new Error("Ekran görüntüsü kaydedilemedi.");
  return { status: "saved", id: row.id };
}

export async function deleteProof(
  userId: string,
  proofId: string,
): Promise<"removed" | "not_found"> {
  if (!UUID_PATTERN.test(proofId)) return "not_found";
  const removed = await db
    .delete(followerProofs)
    .where(
      and(eq(followerProofs.id, proofId), eq(followerProofs.userId, userId)),
    )
    .returning({ id: followerProofs.id });
  return removed.length ? "removed" : "not_found";
}

/** Dosyayı yalnız sahibine ve yöneticiye verir; diğer herkese yokmuş gibi davranır. */
export async function readProof(viewer: Viewer | null, proofId: string) {
  if (!viewer || !UUID_PATTERN.test(proofId)) return null;
  const [row] = await db
    .select({
      userId: followerProofs.userId,
      contentType: followerProofs.contentType,
      data: followerProofs.data,
    })
    .from(followerProofs)
    .where(eq(followerProofs.id, proofId));
  if (!row || (row.userId !== viewer.id && viewer.role !== "admin"))
    return null;
  return { contentType: row.contentType, data: row.data };
}
