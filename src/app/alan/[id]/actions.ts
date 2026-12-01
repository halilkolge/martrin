"use server";

import { SIGN_IN_FOR_OPTION } from "@/lib/availability";
import { canAccess } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/session";
import { cancelOption, placeOption } from "@/server/spaces/availability";

export type OptionActionState = {
  errors?: Record<string, string>;
  expiresAt?: Date;
  removed?: boolean;
};

// Opsiyonu reklam veren paneline girebilen roller koyar (advertiser, agency, admin).
async function optionUser() {
  const user = await getCurrentUser();
  return user && canAccess(user.role, "/panel/reklam-veren") ? user : null;
}

export async function placeOptionAction(
  spaceId: string,
  start: string,
  end: string,
): Promise<OptionActionState> {
  const user = await optionUser();
  if (!user) return { errors: { form: SIGN_IN_FOR_OPTION } };
  const result = await placeOption(user.id, spaceId, { start, end });
  switch (result.status) {
    case "saved":
      return { expiresAt: result.expiresAt ?? undefined };
    case "invalid":
      return { errors: result.errors };
    case "conflict":
      return {
        errors: { form: "Bu tarihler dolu ya da opsiyonlu. Başka tarih seç." },
      };
    case "not_found":
      return { errors: { form: "Bu alan şu an opsiyona açık değil." } };
  }
}

export async function cancelOptionAction(
  optionId: string,
): Promise<OptionActionState> {
  const user = await optionUser();
  if (!user) return { errors: { form: SIGN_IN_FOR_OPTION } };
  return (await cancelOption(user.id, optionId)) === "removed"
    ? { removed: true }
    : { errors: { form: "Opsiyon bulunamadı; süresi dolmuş olabilir." } };
}
