"use server";

import { requireRole } from "@/server/auth/session";
import { reviewSpace } from "@/server/admin/space-queue";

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
  const result = await reviewSpace(
    admin.id,
    spaceId,
    decision === "reject" ? "reject" : "approve",
    reason,
  );
  if (result.status === "invalid") return { errors: result.errors };
  if (result.status === "not_pending")
    return { errors: { form: "Bu ilan artık onay beklemiyor." } };
  return { done: decision };
}
