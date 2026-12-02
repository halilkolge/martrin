"use server";

import { notFound } from "next/navigation";

import { spaceFields } from "@/lib/space-form";
import { requireRole } from "@/server/auth/session";
import { addOwnerBlock, removeOwnerBlock } from "@/server/spaces/availability";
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

export type BlockActionState = {
  errors?: Record<string, string>;
  saved?: boolean;
  removed?: boolean;
};

async function spaceOwner() {
  const user = await requireRole("/panel/satici/alanlar");
  if (user.role !== "space_owner") notFound();
  return user;
}

/** Alan sahibi kendi alanında tarih aralığını bloke eder (#25). */
export async function blockDatesAction(
  spaceId: string,
  start: string,
  end: string,
): Promise<BlockActionState> {
  const user = await spaceOwner();
  const result = await addOwnerBlock(user.id, spaceId, { start, end });
  if (result.status === "not_found") notFound();
  if (result.status === "invalid") return { errors: result.errors };
  if (result.status === "conflict")
    return {
      errors: { form: "Bu tarihler dolu ya da opsiyonlu. Başka tarih seç." },
    };
  return { saved: true };
}

export async function removeBlockAction(
  blockId: string,
): Promise<BlockActionState> {
  const user = await spaceOwner();
  if ((await removeOwnerBlock(user.id, blockId)) === "not_found") notFound();
  return { removed: true };
}
