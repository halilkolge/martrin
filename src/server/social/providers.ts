import { siteUrl } from "@/lib/site-url";

import { tokenKey } from "./token-crypto";

// Platform OAuth ve istatistik uçları (#21). Resmî dokümanlarla doğrulandı (02.12.2026):
// Instagram API with Instagram Login, TikTok Login Kit v2, Google OAuth + YouTube Data API v3.
// Gerçek uygulama anahtarlarıyla canlı deneme, uygulamalar açılınca yapılacak.

export const SOCIAL_PROVIDERS = ["instagram", "tiktok", "youtube"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export type TokenSet = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
};
export type AccountStats = {
  externalId: string;
  username: string | null;
  followers: number;
};
export type Credentials = { clientId: string; clientSecret: string };

/** Kullanıcıya gösterilebilir hata; anahtar ya da yanıt gövdesi içermez. */
export class SocialApiError extends Error {}

type Json = Record<string, unknown>;

async function request(label: string, url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const body = (await response.json().catch(() => ({}))) as Json;
  if (!response.ok)
    throw new SocialApiError(`${label} isteği başarısız (${response.status}).`);
  return body;
}

function form(values: Record<string, string>): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(values),
  };
}

function expiresAt(seconds: unknown, now: Date): Date | null {
  return typeof seconds === "number"
    ? new Date(now.getTime() + seconds * 1000)
    : null;
}

function text(value: unknown, what: string): string {
  if (typeof value === "string" && value) return value;
  if (typeof value === "number") return String(value);
  throw new SocialApiError(`${what} alınamadı.`);
}

function count(value: unknown): number {
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number === "number" && Number.isSafeInteger(number) && number >= 0)
    return number;
  throw new SocialApiError("Takipçi sayısı alınamadı.");
}

const SOON_MS = 5 * 60_000;
const IG_REFRESH_WINDOW_MS = 7 * 86_400_000;

type Provider = {
  label: string;
  env: { id: string; secret: string };
  authorizeUrl(creds: Credentials, redirectUri: string, state: string): string;
  exchange(
    creds: Credentials,
    code: string,
    redirectUri: string,
    now: Date,
  ): Promise<TokenSet>;
  /** Süresi dolmak üzereyse yeni anahtar; gerekmiyorsa null. */
  refresh(
    creds: Credentials,
    tokens: TokenSet,
    now: Date,
  ): Promise<TokenSet | null>;
  stats(accessToken: string): Promise<AccountStats>;
  profileUrl(stats: AccountStats): string;
};

const instagram: Provider = {
  label: "Instagram",
  env: { id: "INSTAGRAM_CLIENT_ID", secret: "INSTAGRAM_CLIENT_SECRET" },
  authorizeUrl: (creds, redirectUri, state) =>
    `https://www.instagram.com/oauth/authorize?${new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "instagram_business_basic",
      state,
    })}`,
  async exchange(creds, code, redirectUri, now) {
    const short = await request(
      "Instagram",
      "https://api.instagram.com/oauth/access_token",
      form({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        // Instagram yönlendirmede kodun sonuna "#_" ekleyebilir.
        code: code.replace(/#_$/, ""),
      }),
    );
    const wrapped = Array.isArray(short.data) ? (short.data[0] as Json) : short;
    // Kısa ömürlü (1 saat) anahtar 60 günlük anahtarla değiştirilir.
    const long = await request(
      "Instagram",
      `https://graph.instagram.com/access_token?${new URLSearchParams({
        grant_type: "ig_exchange_token",
        client_secret: creds.clientSecret,
        access_token: text(wrapped?.access_token, "Erişim anahtarı"),
      })}`,
    );
    return {
      accessToken: text(long.access_token, "Erişim anahtarı"),
      refreshToken: null,
      expiresAt: expiresAt(long.expires_in, now),
    };
  },
  async refresh(_creds, tokens, now) {
    if (
      !tokens.expiresAt ||
      tokens.expiresAt.getTime() - now.getTime() > IG_REFRESH_WINDOW_MS
    )
      return null;
    const body = await request(
      "Instagram",
      `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({
        grant_type: "ig_refresh_token",
        access_token: tokens.accessToken,
      })}`,
    );
    return {
      accessToken: text(body.access_token, "Erişim anahtarı"),
      refreshToken: null,
      expiresAt: expiresAt(body.expires_in, now),
    };
  },
  async stats(accessToken) {
    const body = await request(
      "Instagram",
      `https://graph.instagram.com/v27.0/me?${new URLSearchParams({
        fields: "user_id,username,followers_count",
        access_token: accessToken,
      })}`,
    );
    const user = Array.isArray(body.data) ? (body.data[0] as Json) : body;
    return {
      externalId: text(user?.user_id, "Hesap kimliği"),
      username: typeof user?.username === "string" ? user.username : null,
      followers: count(user?.followers_count),
    };
  },
  profileUrl: (stats) =>
    `https://www.instagram.com/${stats.username ?? ""}`.replace(/\/$/, ""),
};

const TIKTOK_TOKEN = "https://open.tiktokapis.com/v2/oauth/token/";

function tiktokTokens(body: Json, now: Date): TokenSet {
  return {
    accessToken: text(body.access_token, "Erişim anahtarı"),
    refreshToken: text(body.refresh_token, "Yenileme anahtarı"),
    expiresAt: expiresAt(body.expires_in, now),
  };
}

const tiktok: Provider = {
  label: "TikTok",
  env: { id: "TIKTOK_CLIENT_KEY", secret: "TIKTOK_CLIENT_SECRET" },
  authorizeUrl: (creds, redirectUri, state) =>
    `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
      client_key: creds.clientId,
      // Kullanıcı adı user.info.profile, takipçi sayısı user.info.stats ister.
      scope: "user.info.basic,user.info.profile,user.info.stats",
      response_type: "code",
      redirect_uri: redirectUri,
      state,
    })}`,
  async exchange(creds, code, redirectUri, now) {
    const body = await request(
      "TikTok",
      TIKTOK_TOKEN,
      form({
        client_key: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    );
    return tiktokTokens(body, now);
  },
  async refresh(creds, tokens, now) {
    if (
      tokens.expiresAt &&
      tokens.expiresAt.getTime() - now.getTime() > SOON_MS
    )
      return null;
    // Yenileme anahtarı her yenilemede değişir; dönen yenisi saklanmalı.
    const body = await request(
      "TikTok",
      TIKTOK_TOKEN,
      form({
        client_key: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: "refresh_token",
        refresh_token: text(tokens.refreshToken, "Yenileme anahtarı"),
      }),
    );
    return tiktokTokens(body, now);
  },
  async stats(accessToken) {
    const body = await request(
      "TikTok",
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,follower_count",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const error = body.error as Json | undefined;
    if (error && error.code !== "ok")
      throw new SocialApiError("TikTok hesap bilgisi alınamadı.");
    const user = (body.data as Json | undefined)?.user as Json | undefined;
    return {
      externalId: text(user?.open_id, "Hesap kimliği"),
      username: typeof user?.username === "string" ? user.username : null,
      followers: count(user?.follower_count),
    };
  },
  profileUrl: (stats) => `https://www.tiktok.com/@${stats.username ?? ""}`,
};

const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";

const youtube: Provider = {
  label: "YouTube",
  env: { id: "YOUTUBE_CLIENT_ID", secret: "YOUTUBE_CLIENT_SECRET" },
  authorizeUrl: (creds, redirectUri, state) =>
    `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.readonly",
      // Yenileme anahtarı yalnız offline + consent ile her seferinde gelir.
      access_type: "offline",
      prompt: "consent",
      state,
    })}`,
  async exchange(creds, code, redirectUri, now) {
    const body = await request(
      "YouTube",
      GOOGLE_TOKEN,
      form({
        code,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    );
    return {
      accessToken: text(body.access_token, "Erişim anahtarı"),
      refreshToken:
        typeof body.refresh_token === "string" ? body.refresh_token : null,
      expiresAt: expiresAt(body.expires_in, now),
    };
  },
  async refresh(creds, tokens, now) {
    if (
      tokens.expiresAt &&
      tokens.expiresAt.getTime() - now.getTime() > SOON_MS
    )
      return null;
    const body = await request(
      "YouTube",
      GOOGLE_TOKEN,
      form({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: "refresh_token",
        refresh_token: text(tokens.refreshToken, "Yenileme anahtarı"),
      }),
    );
    return {
      accessToken: text(body.access_token, "Erişim anahtarı"),
      refreshToken:
        typeof body.refresh_token === "string"
          ? body.refresh_token
          : tokens.refreshToken,
      expiresAt: expiresAt(body.expires_in, now),
    };
  },
  async stats(accessToken) {
    const body = await request(
      "YouTube",
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const channel = (
      Array.isArray(body.items) ? body.items[0] : null
    ) as Json | null;
    if (!channel) throw new SocialApiError("Bu hesapta YouTube kanalı yok.");
    const statistics = channel.statistics as Json | undefined;
    if (statistics?.hiddenSubscriberCount === true)
      throw new SocialApiError(
        "Abone sayın gizli. YouTube'da görünür yapıp yeniden bağla.",
      );
    const snippet = channel.snippet as Json | undefined;
    return {
      externalId: text(channel.id, "Kanal kimliği"),
      username:
        typeof snippet?.customUrl === "string" ? snippet.customUrl : null,
      followers: count(statistics?.subscriberCount),
    };
  },
  profileUrl: (stats) => `https://www.youtube.com/channel/${stats.externalId}`,
};

export const PROVIDERS: Record<SocialProvider, Provider> = {
  instagram,
  tiktok,
  youtube,
};

export function isSocialProvider(value: string): value is SocialProvider {
  return (SOCIAL_PROVIDERS as readonly string[]).includes(value);
}

/** Platform kimlik bilgileri; ortamda yoksa ya da şifreleme anahtarı yoksa null (özellik kapalı). */
export function credentials(provider: SocialProvider): Credentials | null {
  const { env } = PROVIDERS[provider];
  const clientId = process.env[env.id];
  const clientSecret = process.env[env.secret];
  return clientId && clientSecret && tokenKey()
    ? { clientId, clientSecret }
    : null;
}

export function enabledProviders(): SocialProvider[] {
  return SOCIAL_PROVIDERS.filter((provider) => credentials(provider));
}

/** OAuth dönüş adresi; platform uygulamasına birebir bu adres kaydedilmeli. */
export function redirectUri(provider: SocialProvider): string {
  return `${siteUrl()}/api/sosyal/${provider}/donus`;
}

export const STATE_COOKIE = "martrin_sosyal_durum";
