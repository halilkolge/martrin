import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { influencerProfiles } from "@/db/schema/users";
import { getInfluencerByHandle } from "./get-by-handle";

describe("getInfluencerByHandle", () => {
  it("profili, açık platformları ve aktif paketleri getirir", async () => {
    const result = await getInfluencerByHandle("elifmutfakta");

    expect(result?.influencer.displayName).toBe("Elif Karaca");
    expect(result?.influencer.packages.length).toBeGreaterThan(0);
    expect(
      result?.influencer.platforms.map(({ platform }) => platform),
    ).toEqual(["instagram", "tiktok", "youtube"]);
    expect(result?.influencer).not.toHaveProperty("email");
    expect(result?.influencer).not.toHaveProperty("phone");
    expect(result?.influencer).not.toHaveProperty("passwordHash");
  });

  it("olmayan kullanıcı adı için null döndürür", async () => {
    await expect(getInfluencerByHandle("yok-boyle-biri")).resolves.toBeNull();
  });

  it("benzerleri aynı nişten seçer, kendisini dışarıda bırakır ve dörtle sınırlar", async () => {
    const [profile] = await db
      .select({ id: influencerProfiles.id, niche: influencerProfiles.niche })
      .from(influencerProfiles)
      .where(eq(influencerProfiles.handle, "elifmutfakta"));
    const [candidate] = await db
      .select({ id: influencerProfiles.id, niche: influencerProfiles.niche })
      .from(influencerProfiles)
      .where(eq(influencerProfiles.handle, "denizsokakta"));
    expect(profile).toBeDefined();
    expect(candidate).toBeDefined();
    if (!profile || !candidate) return;

    await db
      .update(influencerProfiles)
      .set({ niche: profile.niche })
      .where(eq(influencerProfiles.id, candidate.id));
    try {
      const result = await getInfluencerByHandle("elifmutfakta");
      expect(result?.similar.map(({ handle }) => handle)).toContain(
        "denizsokakta",
      );
      expect(result?.similar.map(({ handle }) => handle)).not.toContain(
        "elifmutfakta",
      );
      expect(
        result?.similar.every(({ niche }) => niche === profile.niche),
      ).toBe(true);
      expect(result?.similar.length).toBeLessThanOrEqual(4);
    } finally {
      await db
        .update(influencerProfiles)
        .set({ niche: candidate.niche })
        .where(eq(influencerProfiles.id, candidate.id));
    }
  });

  afterAll(async () => {
    await sql.end();
  });
});
