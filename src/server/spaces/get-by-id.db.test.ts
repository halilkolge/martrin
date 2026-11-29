import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { sql as drizzleSql } from "drizzle-orm";

import { db, sql as clientSql } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { getSpaceById } from "./get-by-id";

describe("getSpaceById", () => {
  it("aktif alanı döndürür ve taslak ile olmayan id için null verir", async () => {
    const [active] = await db
      .select({ id: spaces.id })
      .from(spaces)
      .where(eq(spaces.title, "Taksim Işıklı Billboard"));
    expect(active).toBeDefined();
    if (!active) return;

    const [seedSpace] = await db
      .select({ ownerId: spaces.ownerId })
      .from(spaces)
      .where(eq(spaces.id, active.id));
    expect(seedSpace).toBeDefined();
    if (!seedSpace) return;

    const [draft] = await db
      .insert(spaces)
      .values({
        ownerId: seedSpace.ownerId,
        title: "Test Taslak Alanı",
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
    expect(draft).toBeDefined();
    if (!draft) return;

    try {
      const result = await getSpaceById(active.id);
      expect(result).toMatchObject({
        id: active.id,
        title: "Taksim Işıklı Billboard",
        city: "İstanbul",
        prices: expect.arrayContaining([
          expect.objectContaining({ unit: "week", priceKurus: 7_800_000 }),
        ]),
      });
      expect(result).not.toHaveProperty("email");
      expect(result).not.toHaveProperty("phone");
      expect(result).not.toHaveProperty("passwordHash");
      expect(await getSpaceById(draft.id)).toBeNull();
      expect(
        await getSpaceById("00000000-0000-4000-8000-000000000000"),
      ).toBeNull();
      expect(await getSpaceById("not-a-uuid")).toBeNull();
    } finally {
      await db.delete(spaces).where(eq(spaces.id, draft.id));
    }
  });
});

afterAll(async () => {
  await clientSql.end();
});
