import { and, asc, eq, ne, notInArray, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { spacePrices, spaces } from "@/db/schema/spaces";
import { formErrors } from "@/lib/influencer-profile-form";
import { spaceFormSchema, type SpaceFormInput } from "@/lib/space-form";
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
  rejectionReason: string | null;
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
      rejectionReason: spaces.rejectionReason,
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

export type OwnedSpaceDetails = {
  id: string;
  title: string;
  status: (typeof spaces.status.enumValues)[number];
  form: SpaceFormInput;
};

/** Düzenleme formu için alanın bilgileri (yalnız sahibine). */
export async function getOwnedSpaceDetails(
  userId: string,
  spaceId: string,
): Promise<OwnedSpaceDetails | null> {
  if (!UUID_PATTERN.test(spaceId)) return null;
  const [row] = await db
    .select({
      id: spaces.id,
      title: spaces.title,
      status: spaces.status,
      type: spaces.type,
      city: spaces.city,
      district: spaces.district,
      neighborhood: spaces.neighborhood,
      lat: sql<number>`ST_Y(${spaces.location})`,
      lng: sql<number>`ST_X(${spaces.location})`,
      widthCm: spaces.widthCm,
      heightCm: spaces.heightCm,
      lit: spaces.lit,
      digital: spaces.digital,
      facing: spaces.facing,
      printOption: spaces.printOption,
      estDailyViews: spaces.estDailyViews,
    })
    .from(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.ownerId, userId)))
    .limit(1);
  if (!row) return null;
  const meters = (cm: number) => String(cm / 100).replace(".", ",");
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    form: {
      title: row.title,
      type: row.type,
      city: row.city,
      district: row.district,
      neighborhood: row.neighborhood ?? "",
      lat: String(row.lat),
      lng: String(row.lng),
      width: meters(row.widthCm),
      height: meters(row.heightCm),
      lit: row.lit,
      digital: row.digital,
      facing: row.facing ?? "",
      printOption: row.printOption,
      estDailyViews: String(row.estDailyViews),
    },
  };
}

function spaceValues(data: ReturnType<typeof spaceFormSchema.parse>) {
  const { lat, lng, ...rest } = data;
  return {
    ...rest,
    location: sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)`,
  };
}

export type SaveSpaceResult =
  | { status: "saved"; id: string }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "not_found" }
  | { status: "locked" };

/** Yeni alan: sahip oturumdaki kullanıcı, durum her zaman `pending` (onay kuyruğu #62). */
export async function createOwnedSpace(
  userId: string,
  input: SpaceFormInput,
): Promise<SaveSpaceResult> {
  const parsed = spaceFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  const [row] = await db
    .insert(spaces)
    .values({ ...spaceValues(parsed.data), ownerId: userId, status: "pending" })
    .returning({ id: spaces.id });
  if (!row) throw new Error("Alan kaydedilemedi.");
  return { status: "saved", id: row.id };
}

/** Alanı günceller; yayındaki (`active`) alan panelden değiştirilemez (`locked`). */
export async function updateOwnedSpace(
  userId: string,
  spaceId: string,
  input: SpaceFormInput,
): Promise<SaveSpaceResult> {
  const current = await getOwnedSpaceDetails(userId, spaceId);
  if (!current) return { status: "not_found" };
  if (current.status === "active") return { status: "locked" };
  const parsed = spaceFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  await db
    .update(spaces)
    .set({
      ...spaceValues(parsed.data),
      // Reddedilen alan düzenlenince yeniden onaya düşer (#62).
      ...(current.status === "rejected"
        ? { status: "pending" as const, rejectionReason: null }
        : {}),
    })
    .where(
      and(
        eq(spaces.id, spaceId),
        eq(spaces.ownerId, userId),
        ne(spaces.status, "active"),
      ),
    );
  return { status: "saved", id: spaceId };
}
