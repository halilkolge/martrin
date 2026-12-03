import { randomBytes, randomUUID } from "node:crypto";

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { and, eq, inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { influencerPlatforms } from "@/db/schema/influencers";
import { socialConnections } from "@/db/schema/social";
import { influencerProfiles, users } from "@/db/schema/users";
import type { ProfileFormInput } from "@/lib/influencer-profile-form";
import { SOCIAL_PLATFORMS } from "@/lib/search-params";
import { saveOwnProfile } from "@/server/influencers/owner";

import {
  connectAccount,
  listConnections,
  removeConnection,
  syncDueConnections,
} from "./connections";

const REDIRECT = "http://localhost:3000/api/sosyal/youtube/donus";
const created: string[] = [];
const ids = { withProfile: "", noProfile: "", other: "" };

async function addUser(withProfile: boolean) {
  const tag = randomUUID().slice(0, 8);
  const [user] = await db
    .insert(users)
    .values({
      email: `sosyal-${tag}@martrin.example`,
      role: "influencer",
      displayName: `Sosyal Test ${tag}`,
    })
    .returning({ id: users.id });
  if (!user) throw new Error("Kullanıcı eklenemedi.");
  created.push(user.id);
  if (withProfile)
    await db.insert(influencerProfiles).values({
      userId: user.id,
      handle: `sosyal${tag}`,
      city: "İstanbul",
      niche: "Teknoloji",
      gender: "female",
      bio: "Test profili.",
    });
  return user.id;
}

type Reply = [number, unknown];
let replies: Reply[] = [];
const channel = (id: string, subscribers: string) =>
  [
    200,
    {
      items: [
        {
          id,
          snippet: { customUrl: "@ornek" },
          statistics: { subscriberCount: subscribers },
        },
      ],
    },
  ] as Reply;
const tokens = (access: string, refresh?: string): Reply => [
  200,
  {
    access_token: access,
    expires_in: 3600,
    ...(refresh ? { refresh_token: refresh } : {}),
  },
];

beforeAll(async () => {
  vi.stubEnv("SOCIAL_TOKEN_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("YOUTUBE_CLIENT_ID", "istemci");
  vi.stubEnv("YOUTUBE_CLIENT_SECRET", "gizli");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const [status, body] = replies.shift() ?? [500, {}];
      return new Response(JSON.stringify(body), { status });
    }),
  );
  ids.withProfile = await addUser(true);
  ids.noProfile = await addUser(false);
  ids.other = await addUser(true);
});

afterEach(() => {
  replies = [];
});

async function profileState(userId: string) {
  const [row] = await db
    .select({
      status: influencerProfiles.status,
      verified: influencerProfiles.verified,
    })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userId, userId));
  return row;
}

function noPlatforms() {
  return Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
}

async function followersOnProfile(userId: string) {
  const [row] = await db
    .select({
      followers: influencerPlatforms.followers,
      url: influencerPlatforms.url,
    })
    .from(influencerPlatforms)
    .innerJoin(
      influencerProfiles,
      eq(influencerProfiles.id, influencerPlatforms.profileId),
    )
    .where(
      and(
        eq(influencerProfiles.userId, userId),
        eq(influencerPlatforms.platform, "youtube"),
      ),
    );
  return row;
}

describe("sosyal hesap bağlama", () => {
  it("hesabı bağlar, anahtarı şifreli saklar, takipçiyi vitrine yazar", async () => {
    replies = [tokens("erisim-1", "yenileme-1"), channel("UC-test-1", "45000")];
    expect(
      await connectAccount(ids.withProfile, "youtube", "kod", REDIRECT),
    ).toBe("connected");

    const [row] = await db
      .select()
      .from(socialConnections)
      .where(eq(socialConnections.userId, ids.withProfile));
    expect(row?.accessToken).not.toContain("erisim-1");
    expect(row?.refreshToken).not.toContain("yenileme-1");
    expect(await followersOnProfile(ids.withProfile)).toEqual({
      followers: 45_000,
      url: "https://www.youtube.com/channel/UC-test-1",
    });
    expect(await listConnections(ids.withProfile)).toEqual([
      expect.objectContaining({
        platform: "youtube",
        followers: 45_000,
        lastError: null,
      }),
    ]);
    // İncelenmemiş bekleyen profil bağlantıyla onaylanır ve doğrulanmış olur (#132).
    expect(await profileState(ids.withProfile)).toEqual({
      status: "approved",
      verified: true,
    });
  });

  it("profili olmayan kullanıcı bağlar; profil kaydında API değerleri gelir ve onaylanır", async () => {
    replies = [tokens("erisim-5", "yenileme-5"), channel("UC-test-2", "12000")];
    expect(
      await connectAccount(ids.noProfile, "youtube", "kod", REDIRECT),
    ).toBe("connected");
    expect(await profileState(ids.noProfile)).toBeUndefined();

    // Form bu platformu göndermese de API'deki satır yazılır.
    const result = await saveOwnProfile(ids.noProfile, {
      handle: `yeni${randomUUID().slice(0, 8)}`,
      city: "İzmir",
      niche: "Teknoloji",
      gender: "male",
      bio: "Yeni profil.",
      skills: [],
      platforms: noPlatforms(),
    });
    expect(result.status).toBe("saved");
    expect(await followersOnProfile(ids.noProfile)).toEqual({
      followers: 12_000,
      url: "https://www.youtube.com/channel/UC-test-2",
    });
    expect(await profileState(ids.noProfile)).toEqual({
      status: "approved",
      verified: true,
    });
    // Sonraki testlerin günlük güncellemesine karışmasın.
    expect(await removeConnection(ids.noProfile, "youtube")).toBe("removed");
  });

  it("yöneticinin reddettiği profil bağlantıyla onaylanmaz", async () => {
    const [profile] = await db
      .update(influencerProfiles)
      .set({ status: "rejected", reviewedAt: new Date(), verified: false })
      .where(eq(influencerProfiles.userId, ids.other))
      .returning({ id: influencerProfiles.id });
    expect(profile).toBeDefined();
    replies = [tokens("erisim-6", "yenileme-6"), channel("UC-test-3", "5000")];
    expect(await connectAccount(ids.other, "youtube", "kod", REDIRECT)).toBe(
      "connected",
    );
    expect(await profileState(ids.other)).toEqual({
      status: "rejected",
      verified: true,
    });
    // Düzenlenip yeniden onaya düşen profil de yönetici kararını bekler.
    await saveOwnProfile(ids.other, {
      city: "İstanbul",
      niche: "Teknoloji",
      gender: "female",
      bio: "Düzeltildi.",
      skills: [],
      platforms: noPlatforms(),
    });
    expect(await profileState(ids.other)).toEqual({
      status: "pending",
      verified: true,
    });
    expect(await removeConnection(ids.other, "youtube")).toBe("removed");
  });

  it("başkasına bağlı hesabı reddeder", async () => {
    replies = [tokens("erisim-2", "yenileme-2"), channel("UC-test-1", "45000")];
    expect(await connectAccount(ids.other, "youtube", "kod", REDIRECT)).toBe(
      "taken",
    );
    expect(await listConnections(ids.other)).toEqual([]);
  });

  it("profil kaydı beyan edilen sayıyı doğrulanmış sayıyla değiştirir", async () => {
    const platforms = Object.fromEntries(
      SOCIAL_PLATFORMS.map((p) => [
        p,
        { enabled: false, url: "", followers: "" },
      ]),
    ) as ProfileFormInput["platforms"];
    platforms.youtube = {
      enabled: true,
      url: "https://www.youtube.com/@ornek",
      followers: "999.999",
    };
    const result = await saveOwnProfile(ids.withProfile, {
      city: "İstanbul",
      niche: "Teknoloji",
      gender: "female",
      bio: "Test profili.",
      skills: [],
      platforms,
    });
    expect(result.status).toBe("saved");
    expect((await followersOnProfile(ids.withProfile))?.followers).toBe(45_000);
  });

  it("günlük güncelleme süresi dolan anahtarı yeniler ve sayıyı günceller; hatayı kaydeder", async () => {
    const later = new Date(Date.now() + 21 * 3_600_000);
    replies = [tokens("erisim-3"), channel("UC-test-1", "46000")];
    expect(await syncDueConnections(later)).toEqual({ synced: 1, failed: 0 });
    expect((await followersOnProfile(ids.withProfile))?.followers).toBe(46_000);

    // Yeni güncelleme zamanı gelmeden tekrar çalışınca dokunmaz.
    expect(await syncDueConnections(later)).toEqual({ synced: 0, failed: 0 });

    const evenLater = new Date(later.getTime() + 21 * 3_600_000);
    replies = [tokens("erisim-4"), [401, { error: "gizli ayrıntı" }]];
    expect(await syncDueConnections(evenLater)).toEqual({
      synced: 0,
      failed: 1,
    });
    const [view] = await listConnections(ids.withProfile);
    expect(view?.lastError).toBe("YouTube isteği başarısız (401).");
    expect(view?.followers).toBe(46_000);
  });

  it("bağlantı kaldırılır, doğrulanmış rozeti düşer, onay kalır; başkasınınki kaldırılamaz", async () => {
    expect(await removeConnection(ids.other, "youtube")).toBe("not_found");
    expect(await removeConnection(ids.withProfile, "youtube")).toBe("removed");
    expect(await listConnections(ids.withProfile)).toEqual([]);
    expect(await profileState(ids.withProfile)).toEqual({
      status: "approved",
      verified: false,
    });
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  if (created.length) await db.delete(users).where(inArray(users.id, created));
  await sql.end();
});
