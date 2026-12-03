"use server";

import { revalidatePath } from "next/cache";

import { profileFields } from "@/lib/influencer-profile-form";
import { requireRole } from "@/server/auth/session";
import { getSettings } from "@/server/admin/settings";
import { deleteProof } from "@/server/influencers/follower-proofs";
import { getOwnProfile, saveOwnProfile } from "@/server/influencers/owner";
import { removeConnection } from "@/server/social/connections";
import { isSocialProvider } from "@/server/social/providers";

export type ProfileActionState = {
  errors?: Record<string, string>;
  saved?: boolean;
  /** Toplam takipçi eşiğin altında: profil onaya gönderilmedi (#13). */
  belowThreshold?: number;
};

/** Profili kaydeder; oturum, rol ve sahiplik sunucuda yeniden denetlenir. */
export async function saveProfile(
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireRole("/panel/satici/profil");
  if (user.role !== "influencer")
    return {
      errors: { form: "Bu işlem yalnız influencer hesapları içindir." },
    };
  const result = await saveOwnProfile(
    user.id,
    profileFields(formData, formData.has("handle")),
  );
  if (result.status === "invalid") return { errors: result.errors };
  if (result.status !== "saved") return {};
  const profile = await getOwnProfile(user.id);
  return profile?.status === "draft"
    ? { saved: true, belowThreshold: (await getSettings()).minFollowers }
    : { saved: true };
}

/** Sosyal hesap bağlantısını kaldırır (#21); vitrindeki son sayı kalır, doğrulama düşer. */
export async function removeSocialAction(platform: string): Promise<void> {
  const user = await requireRole("/panel/satici/profil");
  if (user.role !== "influencer" || !isSocialProvider(platform)) return;
  await removeConnection(user.id, platform);
  revalidatePath("/panel/satici/profil");
}

/** Takipçi kanıtını siler (#138); yalnız sahibinin kendi kaydı. */
export async function removeProofAction(proofId: string): Promise<void> {
  const user = await requireRole("/panel/satici/profil");
  await deleteProof(user.id, proofId);
}
