import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { socialConnections } from "@/db/schema/social";
import { users } from "@/db/schema/users";
import type { ProfileFormInput } from "@/lib/influencer-profile-form";
import { SOCIAL_PLATFORMS } from "@/lib/search-params";
import { listPendingInfluencers } from "@/server/admin/influencer-queue";

import {
  deleteProof,
  listProofs,
  proofPlatforms,
  readProof,
  saveProof,
} from "./follower-proofs";
import { saveOwnProfile } from "./owner";

const tag = randomUUID().slice(0, 8);
const created: string[] = [];
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 7]);
const viewers = {
  owner: { id: "", role: "influencer" },
  other: { id: "", role: "influencer" },
  admin: { id: "", role: "admin" },
};

async function addUser(role: "influencer" | "admin") {
  const [row] = await db
    .insert(users)
    .values({
      email: `kanit.${randomUUID().slice(0, 8)}@ornek.test`,
      role,
      displayName: "Kanıt Deneme",
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Kullanıcı eklenemedi.");
  created.push(row.id);
  return row.id;
}

beforeAll(async () => {
  viewers.owner.id = await addUser("influencer");
  viewers.other.id = await addUser("influencer");
  viewers.admin.id = await addUser("admin");
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
  platforms.instagram = {
    enabled: true,
    url: "https://instagram.com/kanit",
    followers: "12.000",
  };
  platforms.tiktok = {
    enabled: true,
    url: "https://tiktok.com/@kanit",
    followers: "8.000",
  };
  await saveOwnProfile(viewers.owner.id, {
    handle: `kanit.${tag}`,
    city: "İzmir",
    niche: "Teknoloji",
    gender: "female",
    bio: "Kanıt testi.",
    skills: [],
    platforms,
  });
  // TikTok API ile bağlı: kanıt gerekmez.
  await db.insert(socialConnections).values({
    userId: viewers.owner.id,
    platform: "tiktok",
    externalId: `tt-${tag}`,
    accessToken: "v1:test",
    followers: 8000,
  });
});

describe("takipçi kanıtı (#138)", () => {
  it("yalnız profilde olan ve bağlı olmayan platforma yüklenir", async () => {
    expect(await proofPlatforms(viewers.owner.id)).toEqual(["instagram"]);
    expect(await saveProof(viewers.owner, "tiktok", png)).toMatchObject({
      error: expect.stringContaining("API ile bağlı"),
    });
    expect(await saveProof(viewers.owner, "x", png)).toMatchObject({
      error: expect.any(String),
    });
    expect(await saveProof(viewers.admin, "instagram", png)).toEqual({
      error: "Bu işlem yalnız influencer hesapları içindir.",
    });
    expect(
      await saveProof(viewers.owner, "instagram", Buffer.from("<svg/>")),
    ).toEqual({ error: "Yalnız PNG ya da JPEG görüntü yükleyebilirsin." });
  });

  it("yeniden yükleme eskisinin yerine geçer; sahibi ve yönetici okur, başkası okuyamaz", async () => {
    const first = await saveProof(viewers.owner, "instagram", png);
    const second = await saveProof(viewers.owner, "instagram", jpeg);
    if (!("id" in first) || !("id" in second))
      throw new Error("Kaydedilemedi.");
    expect(second.id).toBe(first.id);
    expect(await listProofs([viewers.owner.id])).toHaveLength(1);

    expect(await readProof(viewers.owner, first.id)).toEqual({
      contentType: "image/jpeg",
      data: jpeg,
    });
    expect((await readProof(viewers.admin, first.id))?.contentType).toBe(
      "image/jpeg",
    );
    expect(await readProof(viewers.other, first.id)).toBeNull();
    expect(await readProof(null, first.id)).toBeNull();
    expect(await readProof(viewers.owner, "yok")).toBeNull();

    // Yönetim kuyruğunda bağlantı olarak görünür.
    const pending = (await listPendingInfluencers()).find(
      (row) => row.handle === `kanit.${tag}`,
    );
    expect(pending?.proofs).toEqual([{ id: first.id, platform: "instagram" }]);
  });

  it("yalnız sahibi siler", async () => {
    const [proof] = await listProofs([viewers.owner.id]);
    if (!proof) throw new Error("Kanıt yok.");
    expect(await deleteProof(viewers.other.id, proof.id)).toBe("not_found");
    expect(await deleteProof(viewers.owner.id, proof.id)).toBe("removed");
    expect(await listProofs([viewers.owner.id])).toEqual([]);
  });
});

afterAll(async () => {
  if (created.length) await db.delete(users).where(inArray(users.id, created));
  await sql.end();
});
