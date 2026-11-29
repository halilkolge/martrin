import { and, asc, eq, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { spacePrices, spaces } from "@/db/schema/spaces";

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SpaceDetail = {
  id: string;
  title: string;
  type: (typeof spaces.type.enumValues)[number];
  city: string;
  district: string;
  lat: number;
  lng: number;
  photoUrl: string | null;
  widthCm: number;
  heightCm: number;
  lit: boolean;
  digital: boolean;
  printOption: (typeof spaces.printOption.enumValues)[number];
  estDailyViews: number;
  spotSeconds: number | null;
  spotsPerHour: number | null;
  prices: {
    unit: (typeof spacePrices.unit.enumValues)[number];
    priceKurus: number;
  }[];
};

export async function getSpaceById(id: string): Promise<SpaceDetail | null> {
  if (!UUID_PATTERN.test(id)) return null;

  const [space] = await db
    .select({
      id: spaces.id,
      title: spaces.title,
      type: spaces.type,
      city: spaces.city,
      district: spaces.district,
      lat: sql<number>`ST_Y(${spaces.location})`,
      lng: sql<number>`ST_X(${spaces.location})`,
      photoUrl: spaces.photoUrl,
      widthCm: spaces.widthCm,
      heightCm: spaces.heightCm,
      lit: spaces.lit,
      digital: spaces.digital,
      printOption: spaces.printOption,
      estDailyViews: spaces.estDailyViews,
      spotSeconds: spaces.spotSeconds,
      spotsPerHour: spaces.spotsPerHour,
    })
    .from(spaces)
    .where(and(eq(spaces.id, id), eq(spaces.status, "active")))
    .limit(1);

  if (!space) return null;

  const prices = await db
    .select({ unit: spacePrices.unit, priceKurus: spacePrices.priceKurus })
    .from(spacePrices)
    .where(eq(spacePrices.spaceId, id))
    .orderBy(asc(spacePrices.unit));

  return { ...space, prices };
}
