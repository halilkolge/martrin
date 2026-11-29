import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db/client";
import { spacePrices, spaces } from "@/db/schema/spaces";
import type { SpacePrice } from "@/lib/space-price";
import type { SpaceCard } from "./search";

export type SpaceDetail = Omit<
  SpaceCard,
  "minPriceKurus" | "minPriceUnit" | "distanceM"
> & {
  widthCm: number;
  heightCm: number;
  printOption: "included" | "extra" | "advertiser";
  estDailyViews: number;
  prices: SpacePrice[];
};

const idSchema = z.uuid();

/** Yalnızca aktif alanı döndürür; geçersiz, olmayan ya da aktif olmayan id için `null`. */
export async function getSpaceById(id: string): Promise<SpaceDetail | null> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return null;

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
      digital: spaces.digital,
      lit: spaces.lit,
      widthCm: spaces.widthCm,
      heightCm: spaces.heightCm,
      printOption: spaces.printOption,
      estDailyViews: spaces.estDailyViews,
    })
    .from(spaces)
    .where(and(eq(spaces.id, parsed.data), eq(spaces.status, "active")));
  if (!space) return null;

  const prices = await db
    .select({ unit: spacePrices.unit, priceKurus: spacePrices.priceKurus })
    .from(spacePrices)
    .where(eq(spacePrices.spaceId, space.id))
    .orderBy(asc(spacePrices.priceKurus));

  return { ...space, prices };
}
