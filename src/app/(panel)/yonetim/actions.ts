"use server";

import { requireRole } from "@/server/auth/session";
import { saveSettings } from "@/server/admin/settings";
import { reviewInfluencer } from "@/server/admin/influencer-queue";
import { reviewSpace, type ReviewResult } from "@/server/admin/space-queue";

export type ReviewActionState = {
  errors?: Record<string, string>;
  done?: "approve" | "reject";
};

/** Alan onay kararı. Yalnız yönetici: requireRole yetkisizse 403 verir. */
export async function reviewSpaceAction(
  spaceId: string,
  decision: "approve" | "reject",
  reason: string,
): Promise<ReviewActionState> {
  const admin = await requireRole("/yonetim");
  const safe = decision === "reject" ? "reject" : "approve";
  return toState(await reviewSpace(admin.id, spaceId, safe, reason), safe);
}

/** Influencer profili onay kararı (#124). Yalnız yönetici. */
export async function reviewInfluencerAction(
  profileId: string,
  decision: "approve" | "reject",
  reason: string,
): Promise<ReviewActionState> {
  const admin = await requireRole("/yonetim");
  const safe = decision === "reject" ? "reject" : "approve";
  return toState(
    await reviewInfluencer(admin.id, profileId, safe, reason),
    safe,
  );
}

async function toState(
  result: ReviewResult,
  decision: "approve" | "reject",
): Promise<ReviewActionState> {
  if (result.status === "invalid") return { errors: result.errors };
  if (result.status === "not_pending")
    return { errors: { form: "Bu kayıt artık onay beklemiyor." } };
  return { done: decision };
}

export type SettingsActionState = {
  errors?: Record<string, string>;
  changed?: number;
};

/** Platform ayarlarını kaydeder (yalnız yönetici); değişenler günlüğe yazılır. */
export async function saveSettingsAction(
  formData: FormData,
): Promise<SettingsActionState> {
  const admin = await requireRole("/yonetim");
  const text = (key: string) => String(formData.get(key) ?? "");
  const result = await saveSettings(admin.id, {
    minFollowers: text("minFollowers"),
    proofAutoApproveHours: text("proofAutoApproveHours"),
    fieldInspectionFee: text("fieldInspectionFee"),
  });
  if (result.status === "invalid") return { errors: result.errors };
  return { changed: result.changed.length };
}
