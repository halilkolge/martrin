"use server";

import { notFound } from "next/navigation";

import { spacePriceFields } from "@/lib/space-price-form";
import { requireRole } from "@/server/auth/session";
import { saveSpacePrices } from "@/server/spaces/owner";

export type SavePricesState = {
  errors?: Record<string, string>;
  saved?: boolean;
};

/** Fiyat formunu kaydeder. Oturum, rol ve sahiplik sunucuda yeniden denetlenir. */
export async function savePrices(
  spaceId: string,
  formData: FormData,
): Promise<SavePricesState> {
  const user = await requireRole(`/panel/satici/alanlar/${spaceId}/fiyatlar`);
  const result = await saveSpacePrices(
    user.id,
    spaceId,
    spacePriceFields(formData),
  );
  if (result.status === "not_found") notFound();
  if (result.status === "invalid") return { errors: result.errors };
  return { saved: true };
}
