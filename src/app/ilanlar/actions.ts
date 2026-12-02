"use server";

import { revalidatePath } from "next/cache";

import { todayInIstanbul } from "@/lib/availability";
import { applicationFields, briefFields } from "@/lib/brief-form";
import { getCurrentUser } from "@/server/auth/session";
import {
  applyToBrief,
  createBrief,
  decideApplication,
  type SaveResult,
} from "@/server/briefs/briefs";

export type BriefActionState = {
  errors?: Record<string, string>;
  savedId?: string;
};

const SIGN_IN = "Devam etmek için giriş yap.";

function toState(result: SaveResult, forbidden: string): BriefActionState {
  if (result.status === "saved") return { savedId: result.id };
  if (result.status === "invalid") return { errors: result.errors };
  if (result.status === "forbidden") return { errors: { form: forbidden } };
  return { errors: { form: "İlan bulunamadı." } };
}

/** Yeni ilan; rol kontrolü createBrief'te (#34). */
export async function createBriefAction(
  formData: FormData,
): Promise<BriefActionState> {
  const user = await getCurrentUser();
  if (!user) return { errors: { form: SIGN_IN } };
  const result = await createBrief(
    user,
    briefFields(formData),
    todayInIstanbul(),
  );
  if (result.status === "saved") revalidatePath("/ilanlar");
  return toState(
    result,
    "İlanı yalnız reklam veren ve ajans hesapları açabilir.",
  );
}

export async function applyAction(
  briefId: string,
  formData: FormData,
): Promise<BriefActionState> {
  const user = await getCurrentUser();
  if (!user) return { errors: { form: SIGN_IN } };
  const result = await applyToBrief(
    user,
    briefId,
    applicationFields(formData),
    todayInIstanbul(),
  );
  return toState(
    result,
    "İlanlara yalnız influencer ve alan sahibi hesapları başvurabilir.",
  );
}

export async function decideAction(
  applicationId: string,
  decision: "accept" | "reject",
): Promise<BriefActionState> {
  const user = await getCurrentUser();
  if (!user) return { errors: { form: SIGN_IN } };
  const result = await decideApplication(
    user.id,
    applicationId,
    decision === "accept" ? "accept" : "reject",
  );
  return result === "done"
    ? { savedId: applicationId }
    : { errors: { form: "Bu başvuru artık karar beklemiyor." } };
}
