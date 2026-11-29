import { afterAll, describe, expect, it } from "vitest";
import { eq, sql as drizzleSql } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";
import { profiles, SEED_COUNTS } from "@/db/seed-data";

import { getSitemapEntries } from "./sitemap-entries";

describe("getSitemapEntries", () => {
  it("yalnız aktif alanları ve bütün influencer handle'larını döndürür", async () => {
    const [owner] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "bogazici@martrin.example"));
    if (!owner) throw new Error("Seed eksik: pnpm db:seed çalıştır.");
    const [draft] = await db
      .insert(spaces)
      .values({
        ownerId: owner.id,
        title: "Site Haritası Taslak",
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
      const { spaces: list, handles } = await getSitemapEntries();
      expect(list.map((space) => space.id)).not.toContain(draft.id);
      expect(list).toHaveLength(SEED_COUNTS.spaces);
      expect(handles).toContain("elifmutfakta");
      expect(handles).toHaveLength(profiles.length);
    } finally {
      await db.delete(spaces).where(eq(spaces.id, draft.id));
    }
  });

  afterAll(async () => {
    await sql.end();
  });
});
