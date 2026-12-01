import { and, asc, eq, notInArray } from "drizzle-orm";

import { db } from "@/db/client";
import { spacePrices, spaces } from "@/db/schema/spaces";
import {
  spacePriceErrors,
  spacePriceFormSchema,
  type PriceUnit,
  type SpacePriceFields,
} from "@/lib/space-price-form";

import { UUID_PATTERN } from "./get-by-id";

// Bu dosyadaki her sorgu owner_id = oturumdaki kullanıcı koşulunu taşır (#24): başkasının alanı okunmaz, yazılmaz.

export type OwnedSpaceSummary = {
  id: string;
  title: string;
  type: (typeof spaces.type.enumValues)[number];
  status: (typeof spaces.status.enumValues)[number];
  units: PriceUnit[];
};

export type OwnedSpace = {
  id: string;
  title: string;
  digital: boolean;
  spotSeconds: number | null;
  spotsPerHour: number | null;
  prices: { unit: PriceUnit; priceKurus: number }[];
};

export async function getOwnedSpaces(
  userId: string,
): Promise<OwnedSpaceSummary[]> {
  const rows = await db
    .select({
      id: spaces.id,
      title: spaces.title,
      type: spaces.type,
      status: spaces.status,
      unit: spacePrices.unit,
    })
    .from(spaces)
    .leftJoin(spacePrices, eq(spacePrices.spaceId, spaces.id))
    .where(eq(spaces.ownerId, userId))
    .orderBy(asc(spaces.title), asc(spacePrices.unit));

  const byId = new Map<string, OwnedSpaceSummary>();
  for (const { unit, ...space } of rows) {
    const item = byId.get(space.id) ?? { ...space, units: [] };
    if (unit) item.units.push(unit);
    byId.set(space.id, item);
  }
  return [...byId.values()];
}

export async function getOwnedSpace(
  userId: string,
  spaceId: string,
): Promise<OwnedSpace | null> {
  if (!UUID_PATTERN.test(spaceId)) return null;
  const [space] = await db
    .select({
      id: spaces.id,
      title: spaces.title,
      digital: spaces.digital,
      spotSeconds: spaces.spotSeconds,
      spotsPerHour: spaces.spotsPerHour,
    })
    .from(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.ownerId, userId)))
    .limit(1);
  if (!space) return null;
  const prices = await db
    .select({ unit: spacePrices.unit, priceKurus: spacePrices.priceKurus })
    .from(spacePrices)
    .where(eq(spacePrices.spaceId, space.id))
    .orderBy(asc(spacePrices.unit));
  return { ...space, prices };
}

export type SaveSpacePricesResult =
  | { status: "saved" }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "not_found" };

/** Alanın fiyat birimlerini ve spot bilgisini tek işlemde kaydeder; alan kullanıcının değilse `not_found`. */
export async function saveSpacePrices(
  userId: string,
  spaceId: string,
  input: SpacePriceFields,
): Promise<SaveSpacePricesResult> {
  const space = await getOwnedSpace(userId, spaceId);
  if (!space) return { status: "not_found" };

  const parsed = spacePriceFormSchema.safeParse({
    ...input,
    digital: space.digital,
  });
  if (!parsed.success)
    return { status: "invalid", errors: spacePriceErrors(parsed.error) };

  const { prices, spotSeconds, spotsPerHour } = parsed.data;
  await db.transaction(async (tx) => {
    await tx.delete(spacePrices).where(
      and(
        eq(spacePrices.spaceId, space.id),
        notInArray(
          spacePrices.unit,
          prices.map((price) => price.unit),
        ),
      ),
    );
    for (const { unit, priceKurus } of prices) {
      await tx
        .insert(spacePrices)
        .values({ spaceId: space.id, unit, priceKurus })
        .onConflictDoUpdate({
          target: [spacePrices.spaceId, spacePrices.unit],
          set: { priceKurus },
        });
    }
    await tx
      .update(spaces)
      .set({ spotSeconds, spotsPerHour })
      .where(and(eq(spaces.id, space.id), eq(spaces.ownerId, userId)));
  });
  return { status: "saved" };
}
