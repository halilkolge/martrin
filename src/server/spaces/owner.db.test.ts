import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq, inArray, sql as drizzleSql } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spacePrices, spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";
import { PRICE_UNITS, type PriceUnit } from "@/lib/space-price-form";

import { getOwnedSpace, getOwnedSpaces, saveSpacePrices } from "./owner";

const OWNER = "test.alansahibi@martrin.example";
const OTHER = "bogazici@martrin.example";
let ownerId = "";
let otherId = "";
let billboardId = "";
let screenId = "";

function form(
  enabled: Partial<Record<PriceUnit, string>>,
  spot: { spotSeconds?: string; spotsPerHour?: string } = {},
) {
  const units = Object.fromEntries(
    PRICE_UNITS.map((unit) => [
      unit,
      { enabled: unit in enabled, price: enabled[unit] ?? "" },
    ]),
  ) as Parameters<typeof saveSpacePrices>[2]["units"];
  return {
    units,
    spotSeconds: spot.spotSeconds ?? "",
    spotsPerHour: spot.spotsPerHour ?? "",
  };
}

async function pricesOf(spaceId: string) {
  return db
    .select({ unit: spacePrices.unit, priceKurus: spacePrices.priceKurus })
    .from(spacePrices)
    .where(eq(spacePrices.spaceId, spaceId))
    .orderBy(asc(spacePrices.unit));
}

async function insertSpace(title: string, digital: boolean) {
  const [row] = await db
    .insert(spaces)
    .values({
      ownerId,
      title,
      type: digital ? "dooh" : "billboard",
      city: "Test şehri",
      district: "Test ilçesi",
      location: drizzleSql`ST_SetSRID(ST_MakePoint(28.985, 41.0369), 4326)`,
      widthCm: 1200,
      heightCm: 400,
      lit: true,
      digital,
      printOption: "extra",
      estDailyViews: 1,
      status: "draft",
    })
    .returning({ id: spaces.id });
  if (!row) throw new Error("Test alanı eklenemedi.");
  await db.insert(spacePrices).values({
    spaceId: row.id,
    unit: "day",
    priceKurus: 100_000,
  });
  return row.id;
}

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.email, [OWNER, OTHER]));
  ownerId = rows.find((row) => row.email === OWNER)?.id ?? "";
  otherId = rows.find((row) => row.email === OTHER)?.id ?? "";
  if (!ownerId || !otherId)
    throw new Error("Seed eksik: pnpm db:seed çalıştır.");
  billboardId = await insertSpace("Sahiplik Testi Billboard", false);
  screenId = await insertSpace("Sahiplik Testi Ekran", true);
});

describe("alan sahibi fiyat işlemleri", () => {
  it("sahibe yalnız kendi alanlarını listeler", async () => {
    const mine = await getOwnedSpaces(ownerId);
    expect(mine.map((space) => space.id).sort()).toEqual(
      [billboardId, screenId].sort(),
    );
    expect(mine.find((space) => space.id === billboardId)?.units).toEqual([
      "day",
    ]);
    const others = await getOwnedSpaces(otherId);
    expect(others.some((space) => space.id === billboardId)).toBe(false);
  });

  it("sahip birim ekler, siler ve fiyat günceller (tek işlemde)", async () => {
    const result = await saveSpacePrices(
      ownerId,
      billboardId,
      form({ week: "78.000", month: "225.000" }),
    );
    expect(result).toEqual({ status: "saved" });
    expect(await pricesOf(billboardId)).toEqual([
      { unit: "week", priceKurus: 7_800_000 },
      { unit: "month", priceKurus: 22_500_000 },
    ]);
  });

  it("dijital alanda spot birimi ve spot bilgisini kaydeder", async () => {
    const result = await saveSpacePrices(
      ownerId,
      screenId,
      form({ spot: "450" }, { spotSeconds: "15", spotsPerHour: "6" }),
    );
    expect(result).toEqual({ status: "saved" });
    expect(await getOwnedSpace(ownerId, screenId)).toMatchObject({
      spotSeconds: 15,
      spotsPerHour: 6,
      prices: [{ unit: "spot", priceKurus: 45_000 }],
    });
  });

  it("başka sahip, olmayan ve geçersiz id için not_found döner, veri değişmez", async () => {
    const before = await pricesOf(billboardId);
    expect(
      await saveSpacePrices(otherId, billboardId, form({ day: "1" })),
    ).toEqual({ status: "not_found" });
    expect(
      await saveSpacePrices(
        ownerId,
        "00000000-0000-4000-8000-000000000000",
        form({ day: "1" }),
      ),
    ).toEqual({ status: "not_found" });
    expect(await getOwnedSpace(ownerId, "gecersiz")).toBeNull();
    expect(await getOwnedSpace(otherId, billboardId)).toBeNull();
    expect(await pricesOf(billboardId)).toEqual(before);
  });

  it("geçersiz girdiyi hata mesajlarıyla reddeder, veri değişmez", async () => {
    const before = await pricesOf(billboardId);
    expect(await saveSpacePrices(ownerId, billboardId, form({}))).toEqual({
      status: "invalid",
      errors: { units: "En az bir fiyat birimi seç." },
    });
    expect(
      await saveSpacePrices(ownerId, billboardId, form({ spot: "450" })),
    ).toEqual({
      status: "invalid",
      errors: { "price.spot": "Spot yalnız dijital ekranlarda satılır." },
    });
    expect(await pricesOf(billboardId)).toEqual(before);
  });
});

afterAll(async () => {
  await db.delete(spaces).where(inArray(spaces.id, [billboardId, screenId]));
  await sql.end();
});
