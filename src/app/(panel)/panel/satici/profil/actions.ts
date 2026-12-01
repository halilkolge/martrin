"use server";

import { profileFields } from "@/lib/influencer-profile-form";
import { requireRole } from "@/server/auth/session";
import { saveOwnProfile } from "@/server/influencers/owner";

export type ProfileActionState = {
  errors?: Record<string, string>;
  saved?: boolean;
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
  return { saved: result.status === "saved" };
}
