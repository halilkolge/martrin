import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { platformSettings } from "@/db/schema/settings";
import { socialConnections } from "@/db/schema/social";
import { users } from "@/db/schema/users";
import type { ProfileFormInput } from "@/lib/influencer-profile-form";
import { SOCIAL_PLATFORMS } from "@/lib/search-params";
import { getInfluencerByHandle } from "@/server/influencers/get-by-handle";
import { getOwnProfile, saveOwnProfile } from "@/server/influencers/owner";
import { searchInfluencers } from "@/server/influencers/search";
import { getSitemapEntries } from "@/server/seo/sitemap-entries";

import { listPendingInfluencers, reviewInfluencer } from "./influencer-queue";

const ADMIN = "test.yonetici@martrin.example";
const suffix = randomUUID().slice(0, 8);
const HANDLE = `onay.${suffix}`;
let adminId = "";
let userId = "";

// Toplam takipçi yönetimdeki eşiğin (varsayılan 5.000) üstünde kalsın diye 12.000.
function profile(
  bio = "Onay testi biyografisi.",
  followers = "12.000",
): ProfileFormInput {
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
  platforms.instagram = {
    enabled: true,
    url: `https://www.instagram.com/${HANDLE}`,
    followers,
  };
  return {
    handle: HANDLE,
    city: "Eskişehir",
    niche: "Teknoloji",
    gender: "other",
    bio,
    skills: [],
    platforms,
  };
}

async function visible() {
  const [byHandle, search, sitemap] = await Promise.all([
    getInfluencerByHandle(HANDLE),
    searchInfluencers({ q: HANDLE }),
    getSitemapEntries(),
  ]);
  return {
    byHandle: byHandle !== null,
    search: search.items.some((item) => item.handle === HANDLE),
    sitemap: sitemap.handles.includes(HANDLE),
  };
}

beforeAll(async () => {
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, ADMIN));
  if (!admin) throw new Error("Seed eksik: pnpm db:seed.");
  adminId = admin.id;
  const [user] = await db
    .insert(users)
    .values({
      email: `onay.${suffix}@ornek.test`,
      role: "influencer",
      displayName: "Onay Deneme",
    })
    .returning({ id: users.id });
  if (!user) throw new Error("Test kullanıcısı eklenemedi.");
  userId = user.id;
});

async function setMinFollowers(value: number | null) {
  if (value === null)
    await db
      .delete(platformSettings)
      .where(eq(platformSettings.key, "minFollowers"));
  else
    await db
      .insert(platformSettings)
      .values({ key: "minFollowers", value })
      .onConflictDoUpdate({ target: platformSettings.key, set: { value } });
}

describe("takipçi eşiği (#13)", () => {
  it("eşik altı profil taslak kalır, kuyruğa girmez; eşik aşılınca onaya düşer", async () => {
    expect(
      (await saveOwnProfile(userId, profile(undefined, "1.200"))).status,
    ).toBe("saved");
    expect((await getOwnProfile(userId))?.status).toBe("draft");
    expect(
      (await listPendingInfluencers()).some((row) => row.handle === HANDLE),
    ).toBe(false);

    // Yönetici eşiği düşürünce bir sonraki kayıtta onaya düşer; ayar her seferinde okunur.
    const saved = await db
      .select({ value: platformSettings.value })
      .from(platformSettings)
      .where(eq(platformSettings.key, "minFollowers"));
    try {
      await setMinFollowers(1_000);
      await saveOwnProfile(userId, profile(undefined, "1.200"));
      expect((await getOwnProfile(userId))?.status).toBe("pending");
      await setMinFollowers(2_000);
      await saveOwnProfile(userId, profile(undefined, "1.200"));
      expect((await getOwnProfile(userId))?.status).toBe("draft");
    } finally {
      const value = saved[0]?.value;
      await setMinFollowers(typeof value === "number" ? value : null);
    }
  });

  it("bağlı ama eşik altı hesap otomatik onaylanmaz", async () => {
    await db.insert(socialConnections).values({
      userId,
      platform: "youtube",
      externalId: `UC-esik-${suffix}`,
      username: "@esik",
      accessToken: "v1:test",
      followers: 300,
    });
    await saveOwnProfile(userId, profile(undefined, "1.200"));
    expect(await getOwnProfile(userId)).toMatchObject({ status: "draft" });
    await db
      .delete(socialConnections)
      .where(eq(socialConnections.userId, userId));
  });
});

describe("influencer onay kuyruğu (#124)", () => {
  it("yeni profil onay bekler ve vitrinde görünmez", async () => {
    expect((await saveOwnProfile(userId, profile())).status).toBe("saved");
    const own = await getOwnProfile(userId);
    expect(own?.status).toBe("pending");
    expect(
      (await listPendingInfluencers()).some((row) => row.handle === HANDLE),
    ).toBe(true);
    expect(await visible()).toEqual({
      byHandle: false,
      search: false,
      sitemap: false,
    });
  });

  it("gerekçesiz reddetmez; gerekçeyle reddeder; düzenleme yeniden onaya düşürür", async () => {
    const id = (await getOwnProfile(userId))?.id ?? "";
    expect(await reviewInfluencer(adminId, id, "reject", "  ")).toEqual({
      status: "invalid",
      errors: { reason: "Gerekçeyi yaz; influencer görecek." },
    });
    expect(
      await reviewInfluencer(adminId, id, "reject", "Profil bilgisi eksik"),
    ).toEqual({ status: "done" });
    expect(await getOwnProfile(userId)).toMatchObject({
      status: "rejected",
      rejectionReason: "Profil bilgisi eksik",
    });
    expect(await reviewInfluencer(adminId, id, "approve")).toEqual({
      status: "not_pending",
    });

    await saveOwnProfile(userId, profile("Düzeltilmiş biyografi."));
    expect(await getOwnProfile(userId)).toMatchObject({
      status: "pending",
      rejectionReason: null,
    });
  });

  it("onaylanan profil vitrine çıkar, düzenlemede yayında kalır", async () => {
    const id = (await getOwnProfile(userId))?.id ?? "";
    expect(await reviewInfluencer(adminId, id, "approve")).toEqual({
      status: "done",
    });
    expect(await visible()).toEqual({
      byHandle: true,
      search: true,
      sitemap: true,
    });
    await saveOwnProfile(userId, profile("Yeni biyografi."));
    expect((await getOwnProfile(userId))?.status).toBe("approved");
  });
});

afterAll(async () => {
  if (userId) await db.delete(users).where(eq(users.id, userId));
  await sql.end();
});
