import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { packages } from "@/db/schema/influencers";
import { influencerProfiles, users } from "@/db/schema/users";
import type { ProfileFormInput } from "@/lib/influencer-profile-form";
import { SOCIAL_PLATFORMS } from "@/lib/search-params";

import {
  getOwnPackage,
  getOwnProfile,
  saveOwnPackage,
  saveOwnProfile,
} from "./owner";

const NEW_USER = "test.influencer@martrin.example";
const OTHER_USER = "elif@martrin.example";
let newUserId = "";
let otherUserId = "";

function profile(extra: Partial<ProfileFormInput> = {}): ProfileFormInput {
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
  return {
    city: "İzmir",
    niche: "Moda & Stil",
    gender: "female",
    bio: "Test biyografisi.",
    skills: ["Reels"],
    platforms,
    ...extra,
  };
}

const pkg = {
  title: "Test Reels",
  description: "Bir Reels videosu.",
  price: "12.500",
  deliveryDays: "4",
  active: true,
};

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.email, [NEW_USER, OTHER_USER]));
  newUserId = rows.find((r) => r.email === NEW_USER)?.id ?? "";
  otherUserId = rows.find((r) => r.email === OTHER_USER)?.id ?? "";
  if (!newUserId || !otherUserId) throw new Error("Seed eksik: pnpm db:seed.");
  await db
    .delete(influencerProfiles)
    .where(eq(influencerProfiles.userId, newUserId));
});

describe("influencer profili ve paketleri", () => {
  it("alınmış kullanıcı adıyla profil oluşturmaz", async () => {
    expect(
      await saveOwnProfile(newUserId, profile({ handle: "elifmutfakta" })),
    ).toEqual({
      status: "invalid",
      errors: { handle: "Bu kullanıcı adı alınmış." },
    });
    expect(await getOwnProfile(newUserId)).toBeNull();
  });

  it("profil oluşturur, günceller ve platformları tek işlemde değiştirir", async () => {
    const created = await saveOwnProfile(
      newUserId,
      profile({
        handle: "test.influencer",
        platforms: {
          ...profile().platforms,
          instagram: {
            enabled: true,
            url: "https://instagram.com/test",
            followers: "12.000",
          },
        },
      }),
    );
    expect(created).toMatchObject({
      status: "saved",
      handle: "test.influencer",
    });

    const updated = await saveOwnProfile(
      newUserId,
      profile({
        handle: "baska.ad",
        bio: "Güncel biyografi.",
        platforms: {
          ...profile().platforms,
          tiktok: {
            enabled: true,
            url: "https://www.tiktok.com/@test",
            followers: "500",
          },
        },
      }),
    );
    expect(updated).toMatchObject({
      status: "saved",
      handle: "test.influencer",
    });
    expect(await getOwnProfile(newUserId)).toMatchObject({
      handle: "test.influencer",
      bio: "Güncel biyografi.",
      platforms: [
        {
          platform: "tiktok",
          url: "https://www.tiktok.com/@test",
          followers: 500,
        },
      ],
    });
    const [row] = await db
      .select({ verified: influencerProfiles.verified })
      .from(influencerProfiles)
      .where(eq(influencerProfiles.userId, newUserId));
    expect(row?.verified).toBe(false);
  });

  it("paket ekler, günceller; başkasının paketine dokunamaz", async () => {
    const created = await saveOwnPackage(newUserId, null, pkg);
    expect(created.status).toBe("saved");
    const id = created.status === "saved" ? (created.id ?? "") : "";
    expect(await getOwnPackage(newUserId, id)).toMatchObject({
      title: "Test Reels",
      priceKurus: 1_250_000,
    });
    expect(
      await saveOwnPackage(newUserId, id, { ...pkg, active: false }),
    ).toMatchObject({ status: "saved" });
    expect((await getOwnPackage(newUserId, id))?.active).toBe(false);

    expect(await saveOwnPackage(newUserId, null, pkg)).toEqual({
      status: "invalid",
      errors: { title: "Bu başlıkta bir paketin var." },
    });

    const [othersPackage] = await db
      .select({ id: packages.id, title: packages.title })
      .from(packages)
      .innerJoin(
        influencerProfiles,
        eq(influencerProfiles.id, packages.profileId),
      )
      .where(eq(influencerProfiles.userId, otherUserId))
      .limit(1);
    if (!othersPackage) throw new Error("Seed paketi yok.");
    expect(await getOwnPackage(newUserId, othersPackage.id)).toBeNull();
    expect(
      await saveOwnPackage(newUserId, othersPackage.id, {
        ...pkg,
        title: "Ele geçirildi",
      }),
    ).toEqual({ status: "not_found" });
    const [after] = await db
      .select({ title: packages.title })
      .from(packages)
      .where(eq(packages.id, othersPackage.id));
    expect(after?.title).toBe(othersPackage.title);
  });

  it("profili olmayan kullanıcı paket ekleyemez", async () => {
    const [advertiser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "test.reklamveren@martrin.example"));
    expect(await saveOwnPackage(advertiser?.id ?? "", null, pkg)).toEqual({
      status: "not_found",
    });
  });
});

afterAll(async () => {
  await db
    .delete(influencerProfiles)
    .where(eq(influencerProfiles.userId, newUserId));
  await sql.end();
});
