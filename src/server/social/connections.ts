import { and, asc, eq, isNull, lt, ne, or } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerPlatforms } from "@/db/schema/influencers";
import { socialConnections } from "@/db/schema/social";
import { influencerProfiles } from "@/db/schema/users";

import {
  PROVIDERS,
  SocialApiError,
  credentials,
  type AccountStats,
  type SocialProvider,
  type TokenSet,
} from "./providers";
import { decryptToken, encryptToken } from "./token-crypto";

// Her sorgu oturumdaki kullanıcının kendi bağlantısıyla sınırlı (#21). Anahtarlar yalnız
// şifreli yazılır, kullanıcıya hiçbir zaman döndürülmez.

/** Günlük güncellemede bu kadar saatten eski bağlantılar yenilenir. */
export const SYNC_AFTER_HOURS = 20;

export type ConnectionView = {
  platform: SocialProvider;
  username: string | null;
  followers: number | null;
  syncedAt: Date | null;
  lastError: string | null;
};

export async function listConnections(
  userId: string,
): Promise<ConnectionView[]> {
  const rows = await db
    .select({
      platform: socialConnections.platform,
      username: socialConnections.username,
      followers: socialConnections.followers,
      syncedAt: socialConnections.syncedAt,
      lastError: socialConnections.lastError,
    })
    .from(socialConnections)
    .where(eq(socialConnections.userId, userId))
    .orderBy(asc(socialConnections.platform));
  return rows as ConnectionView[];
}

function sealed(tokens: TokenSet) {
  return {
    accessToken: encryptToken(tokens.accessToken),
    refreshToken: tokens.refreshToken
      ? encryptToken(tokens.refreshToken)
      : null,
    tokenExpiresAt: tokens.expiresAt,
  };
}

function errorText(error: unknown): string {
  // Ham hata metni (yanıt gövdesi, adres) kullanıcıya ve veritabanına yazılmaz.
  return error instanceof SocialApiError
    ? error.message
    : "Güncelleme başarısız. Biraz sonra tekrar denenecek.";
}

/** Doğrulanan takipçi sayısını influencer'ın vitrindeki platform satırına yazar. */
async function applyFollowers(
  executor: Pick<typeof db, "select" | "insert">,
  userId: string,
  provider: SocialProvider,
  stats: AccountStats,
) {
  const [profile] = await executor
    .select({ id: influencerProfiles.id })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userId, userId));
  if (!profile) return;
  await executor
    .insert(influencerPlatforms)
    .values({
      profileId: profile.id,
      platform: provider,
      url: PROVIDERS[provider].profileUrl(stats),
      followers: stats.followers,
    })
    .onConflictDoUpdate({
      target: [influencerPlatforms.profileId, influencerPlatforms.platform],
      set: {
        url: PROVIDERS[provider].profileUrl(stats),
        followers: stats.followers,
      },
    });
}

export type ConnectResult = "connected" | "no_profile" | "taken" | "disabled";

/** OAuth dönüşündeki kodla hesabı bağlar, takipçi sayısını doğrular ve vitrine yazar. */
export async function connectAccount(
  userId: string,
  provider: SocialProvider,
  code: string,
  redirectUri: string,
  now = new Date(),
): Promise<ConnectResult> {
  const creds = credentials(provider);
  if (!creds) return "disabled";
  const [profile] = await db
    .select({ id: influencerProfiles.id })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userId, userId));
  if (!profile) return "no_profile";

  const api = PROVIDERS[provider];
  const tokens = await api.exchange(creds, code, redirectUri, now);
  const stats = await api.stats(tokens.accessToken);

  const [owner] = await db
    .select({ id: socialConnections.id })
    .from(socialConnections)
    .where(
      and(
        eq(socialConnections.platform, provider),
        eq(socialConnections.externalId, stats.externalId),
        ne(socialConnections.userId, userId),
      ),
    );
  if (owner) return "taken";

  const values = {
    ...sealed(tokens),
    externalId: stats.externalId,
    username: stats.username,
    followers: stats.followers,
    syncedAt: now,
    lastError: null,
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(socialConnections)
      .values({ userId, platform: provider, ...values })
      .onConflictDoUpdate({
        target: [socialConnections.userId, socialConnections.platform],
        set: values,
      });
    await applyFollowers(tx, userId, provider, stats);
  });
  return "connected";
}

export async function removeConnection(
  userId: string,
  provider: SocialProvider,
): Promise<"removed" | "not_found"> {
  const removed = await db
    .delete(socialConnections)
    .where(
      and(
        eq(socialConnections.userId, userId),
        eq(socialConnections.platform, provider),
      ),
    )
    .returning({ id: socialConnections.id });
  return removed.length ? "removed" : "not_found";
}

type ConnectionRow = typeof socialConnections.$inferSelect;

/** Tek bağlantıyı günceller: gerekirse anahtarı yeniler, takipçi sayısını yeniden okur. */
export async function syncConnection(
  row: ConnectionRow,
  now = new Date(),
): Promise<boolean> {
  const provider = row.platform as SocialProvider;
  const fail = async (message: string) => {
    await db
      .update(socialConnections)
      .set({ lastError: message })
      .where(eq(socialConnections.id, row.id));
    return false;
  };
  const creds = credentials(provider);
  if (!creds) return fail("Platform bağlantısı şu an kapalı.");

  try {
    const api = PROVIDERS[provider];
    let tokens: TokenSet = {
      accessToken: decryptToken(row.accessToken),
      refreshToken: row.refreshToken ? decryptToken(row.refreshToken) : null,
      expiresAt: row.tokenExpiresAt,
    };
    const renewed = await api.refresh(creds, tokens, now);
    if (renewed) {
      tokens = renewed;
      // TikTok yenileme anahtarı dönerken eskisi geçersizleşir: hemen kaydet.
      await db
        .update(socialConnections)
        .set(sealed(tokens))
        .where(eq(socialConnections.id, row.id));
    }
    const stats = await api.stats(tokens.accessToken);
    if (stats.externalId !== row.externalId)
      return fail("Bağlı hesap değişmiş. Hesabı yeniden bağla.");
    await db.transaction(async (tx) => {
      await tx
        .update(socialConnections)
        .set({
          username: stats.username,
          followers: stats.followers,
          syncedAt: now,
          lastError: null,
        })
        .where(eq(socialConnections.id, row.id));
      await applyFollowers(tx, row.userId, provider, stats);
    });
    return true;
  } catch (error) {
    return fail(errorText(error));
  }
}

/** Zamanlanmış günlük güncelleme: son güncellemesi eski olan her bağlantı. */
export async function syncDueConnections(now = new Date()) {
  const cutoff = new Date(now.getTime() - SYNC_AFTER_HOURS * 3_600_000);
  // shortcut: bağlantılar sırayla güncellenir; binlerce hesapta kuyruk/parti gerekir.
  const rows = await db
    .select()
    .from(socialConnections)
    .where(
      or(
        isNull(socialConnections.syncedAt),
        lt(socialConnections.syncedAt, cutoff),
      ),
    );
  let synced = 0;
  for (const row of rows) if (await syncConnection(row, now)) synced += 1;
  return { synced, failed: rows.length - synced };
}
