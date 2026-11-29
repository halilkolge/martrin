"use server";

import { notFound } from "next/navigation";

import { packageFields } from "@/lib/package-form";
import { requireRole } from "@/server/auth/session";
import { saveOwnPackage } from "@/server/influencers/owner";

export type PackageActionState = {
  errors?: Record<string, string>;
  savedId?: string;
};

/** Paketi ekler (`packageId` null) ya da günceller; sahiplik sunucuda denetlenir. */
export async function savePackage(
  packageId: string | null,
  formData: FormData,
): Promise<PackageActionState> {
  const user = await requireRole("/panel/satici/paketler");
  const result = await saveOwnPackage(
    user.id,
    packageId,
    packageFields(formData),
  );
  if (result.status === "not_found") notFound();
  if (result.status === "invalid") return { errors: result.errors };
  return { savedId: result.id };
}
