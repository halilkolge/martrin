import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, sql } from "@/db/client";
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

function profile(bio = "Onay testi biyografisi."): ProfileFormInput {
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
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
