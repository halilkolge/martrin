import { afterAll, describe, expect, it } from "vitest";
import { eq, sql as drizzleSql } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { getSpaceById } from "./get-by-id";

async function seedSpace() {
  const [space] = await db
    .select({ id: spaces.id, ownerId: spaces.ownerId })
    .from(spaces)
    .where(eq(spaces.title, "Taksim Işıklı Billboard"));
  if (!space) throw new Error("Tohum verisi eksik: pnpm db:seed çalıştır.");
  return space;
}

describe("getSpaceById", () => {
  it("aktif alanı ayrıntıları ve fiyatlarıyla döndürür", async () => {
    const { id } = await seedSpace();
    const space = await getSpaceById(id);

    expect(space).toMatchObject({
      id,
      title: "Taksim Işıklı Billboard",
      city: "İstanbul",
    });
    expect(space?.lat).toBeCloseTo(41.0369, 3);
    expect(space?.prices).toContainEqual({
      unit: "week",
      priceKurus: 7_800_000,
    });
    expect(space).not.toHaveProperty("ownerId");
    expect(space).not.toHaveProperty("status");
  });

  it("taslak alan için null döndürür", async () => {
    const { ownerId } = await seedSpace();
    const [draft] = await db
      .insert(spaces)
      .values({
        ownerId,
        title: "Test Taslak Detay",
        type: "billboard",
        city: "İstanbul",
        district: "Beyoğlu",
        location: drizzleSql`ST_SetSRID(ST_MakePoint(28.985, 41.0369), 4326)`,
        widthCm: 1200,
        heightCm: 400,
        lit: true,
        digital: false,
        printOption: "extra",
        estDailyViews: 1,
        status: "draft",
      })
      .returning({ id: spaces.id });
    if (!draft) throw new Error("Taslak alan eklenemedi.");
    try {
      expect(await getSpaceById(draft.id)).toBeNull();
    } finally {
      await db.delete(spaces).where(eq(spaces.id, draft.id));
    }
  });

  it("olmayan ve geçersiz id için null döndürür", async () => {
    expect(
      await getSpaceById("00000000-0000-4000-8000-000000000000"),
    ).toBeNull();
    expect(await getSpaceById("gecersiz-id")).toBeNull();
  });

  afterAll(async () => {
    await sql.end();
  });
});
