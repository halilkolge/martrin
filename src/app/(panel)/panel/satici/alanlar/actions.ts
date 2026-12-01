"use server";

import { notFound } from "next/navigation";

import { spaceFields } from "@/lib/space-form";
import { requireRole } from "@/server/auth/session";
import { createOwnedSpace, updateOwnedSpace } from "@/server/spaces/owner";

export type SpaceActionState = {
  errors?: Record<string, string>;
  savedId?: string;
};

const LOCKED = "Yayındaki alanı değiştirmek için bize yaz.";

/** Alan ekler (`spaceId` null) ya da günceller; rol, sahiplik ve durum sunucuda denetlenir. */
export async function saveSpace(
  spaceId: string | null,
  formData: FormData,
): Promise<SpaceActionState> {
  const user = await requireRole("/panel/satici/alanlar");
  if (user.role !== "space_owner") notFound();
  const input = spaceFields(formData);
  const result = spaceId
    ? await updateOwnedSpace(user.id, spaceId, input)
    : await createOwnedSpace(user.id, input);
  if (result.status === "not_found") notFound();
  if (result.status === "locked") return { errors: { form: LOCKED } };
  if (result.status === "invalid") return { errors: result.errors };
  return { savedId: result.id };
}
