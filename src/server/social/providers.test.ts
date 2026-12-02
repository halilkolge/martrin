import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { PROVIDERS, credentials, enabledProviders } from "./providers";

const creds = { clientId: "istemci", clientSecret: "gizli" };
const now = new Date("2026-12-02T09:00:00Z");
const REDIRECT = "https://martrin.example/api/sosyal/x/donus";

type Call = { url: string; init?: RequestInit };

/** Sırayla verilen yanıtları döndüren sahte fetch; çağrıları kaydeder. */
function mockFetch(...responses: [number, unknown][]) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      const [status, body] = responses.shift() ?? [500, {}];
      return new Response(JSON.stringify(body), { status });
    }),
  );
  return calls;
}

const formOf = (call: Call | undefined) =>
  Object.fromEntries(new URLSearchParams(String(call?.init?.body)));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Instagram", () => {
  const ig = PROVIDERS.instagram;

  it("yetki adresi kapsamı ve durumu taşır", () => {
    const url = new URL(ig.authorizeUrl(creds, REDIRECT, "durum"));
    expect(url.origin + url.pathname).toBe(
      "https://www.instagram.com/oauth/authorize",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "istemci",
      redirect_uri: REDIRECT,
      response_type: "code",
      scope: "instagram_business_basic",
      state: "durum",
    });
  });

  it("kodu 60 günlük anahtarla değiştirir ve takipçiyi okur", async () => {
    const calls = mockFetch(
      [200, { data: [{ access_token: "kisa", user_id: "17841" }] }],
      [
        200,
        { access_token: "uzun", token_type: "bearer", expires_in: 5_184_000 },
      ],
      [
        200,
        {
          data: [
            {
              user_id: "17841",
              username: "ornek.hesap",
              followers_count: 12_400,
            },
          ],
        },
      ],
    );
    const tokens = await ig.exchange(creds, "kod#_", REDIRECT, now);
    expect(formOf(calls[0])).toMatchObject({
      code: "kod",
      grant_type: "authorization_code",
    });
    expect(calls[1]?.url).toContain("grant_type=ig_exchange_token");
    expect(tokens).toEqual({
      accessToken: "uzun",
      refreshToken: null,
      expiresAt: new Date(now.getTime() + 5_184_000_000),
    });
    const stats = await ig.stats(tokens.accessToken);
    expect(stats).toEqual({
      externalId: "17841",
      username: "ornek.hesap",
      followers: 12_400,
    });
    expect(ig.profileUrl(stats)).toBe("https://www.instagram.com/ornek.hesap");
  });

  it("yalnız bitişe 7 günden az kalınca yeniler", async () => {
    const far = {
      accessToken: "a",
      refreshToken: null,
      expiresAt: new Date(now.getTime() + 8 * 86_400_000),
    };
    expect(await ig.refresh(creds, far, now)).toBeNull();
    mockFetch([200, { access_token: "yeni", expires_in: 5_184_000 }]);
    const near = { ...far, expiresAt: new Date(now.getTime() + 86_400_000) };
    expect((await ig.refresh(creds, near, now))?.accessToken).toBe("yeni");
  });

  it("takipçi sayısı yoksa ya da istek başarısızsa anlaşılır hata verir", async () => {
    mockFetch([200, { user_id: "1", username: "x" }]);
    await expect(ig.stats("a")).rejects.toThrow("Takipçi sayısı alınamadı.");
    mockFetch([400, { error: { message: "gizli ayrıntı" } }]);
    await expect(ig.stats("a")).rejects.toThrow(
      "Instagram isteği başarısız (400).",
    );
  });
});

describe("TikTok", () => {
  const tt = PROVIDERS.tiktok;

  it("kullanıcı adı ve takipçi kapsamlarını ister", () => {
    const url = new URL(tt.authorizeUrl(creds, REDIRECT, "durum"));
    expect(url.searchParams.get("scope")).toBe(
      "user.info.basic,user.info.profile,user.info.stats",
    );
    expect(url.searchParams.get("client_key")).toBe("istemci");
  });

  it("yenilemede dönen yeni yenileme anahtarını kullanır", async () => {
    const calls = mockFetch([
      200,
      {
        access_token: "a2",
        refresh_token: "r2",
        expires_in: 7200,
        refresh_expires_in: 15_552_000,
      },
    ]);
    const expired = {
      accessToken: "a1",
      refreshToken: "r1",
      expiresAt: new Date(now.getTime() - 1),
    };
    expect(await tt.refresh(creds, expired, now)).toEqual({
      accessToken: "a2",
      refreshToken: "r2",
      expiresAt: new Date(now.getTime() + 7_200_000),
    });
    expect(formOf(calls[0])).toMatchObject({
      grant_type: "refresh_token",
      refresh_token: "r1",
    });
    const fresh = {
      ...expired,
      expiresAt: new Date(now.getTime() + 3_600_000),
    };
    expect(await tt.refresh(creds, fresh, now)).toBeNull();
  });

  it("kullanıcı bilgisini okur; hata kodunda reddeder", async () => {
    const calls = mockFetch([
      200,
      {
        data: {
          user: {
            open_id: "o1",
            username: "ornekhesap",
            follower_count: 9_800,
          },
        },
        error: { code: "ok" },
      },
    ]);
    expect(await tt.stats("a")).toEqual({
      externalId: "o1",
      username: "ornekhesap",
      followers: 9_800,
    });
    expect(new Headers(calls[0]?.init?.headers).get("Authorization")).toBe(
      "Bearer a",
    );
    mockFetch([200, { data: {}, error: { code: "access_token_invalid" } }]);
    await expect(tt.stats("a")).rejects.toThrow(
      "TikTok hesap bilgisi alınamadı.",
    );
  });
});

describe("YouTube", () => {
  const yt = PROVIDERS.youtube;

  it("çevrimdışı erişim ve yalnız okuma kapsamı ister", () => {
    const url = new URL(yt.authorizeUrl(creds, REDIRECT, "durum"));
    expect(url.searchParams.get("scope")).toBe(
      "https://www.googleapis.com/auth/youtube.readonly",
    );
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
  });

  it("abone sayısını okur; gizli sayıda ve kanalsız hesapta hata verir", async () => {
    mockFetch([
      200,
      {
        items: [
          {
            id: "UC1",
            snippet: { customUrl: "@ornek" },
            statistics: {
              subscriberCount: "45000",
              hiddenSubscriberCount: false,
            },
          },
        ],
      },
    ]);
    const stats = await yt.stats("a");
    expect(stats).toEqual({
      externalId: "UC1",
      username: "@ornek",
      followers: 45_000,
    });
    expect(yt.profileUrl(stats)).toBe("https://www.youtube.com/channel/UC1");
    mockFetch([
      200,
      { items: [{ id: "UC1", statistics: { hiddenSubscriberCount: true } }] },
    ]);
    await expect(yt.stats("a")).rejects.toThrow("Abone sayın gizli.");
    mockFetch([200, { items: [] }]);
    await expect(yt.stats("a")).rejects.toThrow(
      "Bu hesapta YouTube kanalı yok.",
    );
  });

  it("yenilemede yenileme anahtarı dönmezse eskisini korur", async () => {
    mockFetch([200, { access_token: "a2", expires_in: 3599 }]);
    const tokens = {
      accessToken: "a1",
      refreshToken: "r1",
      expiresAt: new Date(now.getTime() + 60_000),
    };
    expect((await yt.refresh(creds, tokens, now))?.refreshToken).toBe("r1");
  });
});

describe("özellik açma", () => {
  it("kimlik bilgisi ve şifreleme anahtarı olmadan platform kapalı", () => {
    vi.stubEnv("SOCIAL_TOKEN_KEY", "");
    vi.stubEnv("YOUTUBE_CLIENT_ID", "id");
    vi.stubEnv("YOUTUBE_CLIENT_SECRET", "secret");
    expect(credentials("youtube")).toBeNull();
    vi.stubEnv("SOCIAL_TOKEN_KEY", randomBytes(32).toString("base64"));
    vi.stubEnv("INSTAGRAM_CLIENT_ID", "");
    vi.stubEnv("TIKTOK_CLIENT_KEY", "");
    expect(enabledProviders()).toEqual(["youtube"]);
  });
});
