import { and, asc, eq, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerPlatforms } from "@/db/schema/influencers";
import { socialConnections } from "@/db/schema/social";
import { influencerProfiles } from "@/db/schema/users";
import { getSettings } from "@/server/admin/settings";

import {
  PROVIDERS,
  SocialApiError,
  credentials,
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

type Executor = Pick<typeof db, "select" | "insert" | "update">;

/**
 * Bağlı hesapların doğrulanmış değerlerini profile yazar (#132): her bağlantının platform
 * satırı (adres, takipçi) API'deki değerle yazılır, profil `verified` olur. Yöneticinin hiç
 * incelemediği bekleyen profil otomatik onaylanır; yöneticinin reddettiği profil onaylanmaz.
 * Takipçi eşiği (#13): toplam takipçi yönetim ayarının altındaysa bekleyen profil taslağa
 * döner (kuyruğa girmez, otomatik onaylanmaz); eşik aşılınca taslak yeniden onaya düşer.
 * Profil yoksa bir şey yapmaz; profil kaydedilince yeniden çağrılır.
 */
export async function applyConnections(executor: Executor, userId: string) {
  const [profile] = await executor
    .select({ id: influencerProfiles.id })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userId, userId));
  if (!profile) return;
  const rows = await executor
    .select({
      platform: socialConnections.platform,
      externalId: socialConnections.externalId,
      username: socialConnections.username,
      followers: socialConnections.followers,
    })
    .from(socialConnections)
    .where(
      and(
        eq(socialConnections.userId, userId),
        isNotNull(socialConnections.followers),
      ),
    );
  for (const row of rows) {
    const provider = row.platform as SocialProvider;
    const values = {
      url: PROVIDERS[provider].profileUrl({
        ...row,
        followers: row.followers ?? 0,
      }),
      followers: row.followers ?? 0,
    };
    await executor
      .insert(influencerPlatforms)
      .values({ profileId: profile.id, platform: provider, ...values })
      .onConflictDoUpdate({
        target: [influencerPlatforms.profileId, influencerPlatforms.platform],
        set: values,
      });
  }
  const verified = rows.length > 0;
  await executor
    .update(influencerProfiles)
    .set({ verified })
    .where(eq(influencerProfiles.id, profile.id));

  const [sum] = await executor
    .select({
      total: sql<string>`coalesce(sum(${influencerPlatforms.followers}), 0)`,
    })
    .from(influencerPlatforms)
    .where(eq(influencerPlatforms.profileId, profile.id));
  const { minFollowers } = await getSettings(executor);
  const enough = Number(sum?.total ?? 0) >= minFollowers;
  // Onaylı ya da reddedilmiş profil eşik yüzünden değişmez; yalnız taslak ↔ bekliyor.
  await executor
    .update(influencerProfiles)
    .set({ status: enough ? "pending" : "draft" })
    .where(
      and(
        eq(influencerProfiles.id, profile.id),
        eq(influencerProfiles.status, enough ? "draft" : "pending"),
      ),
    );

  if (verified && enough)
    await executor
      .update(influencerProfiles)
      .set({ status: "approved" })
      .where(
        and(
          eq(influencerProfiles.id, profile.id),
          eq(influencerProfiles.status, "pending"),
          isNull(influencerProfiles.reviewedAt),
        ),
      );
}

export type ConnectResult = "connected" | "taken" | "disabled";

/** OAuth dönüşündeki kodla hesabı bağlar, takipçi sayısını doğrular; profil varsa vitrine yazar. */
export async function connectAccount(
  userId: string,
  provider: SocialProvider,
  code: string,
  redirectUri: string,
  now = new Date(),
): Promise<ConnectResult> {
  const creds = credentials(provider);
  if (!creds) return "disabled";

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
    await applyConnections(tx, userId);
  });
  return "connected";
}

export async function removeConnection(
  userId: string,
  provider: SocialProvider,
): Promise<"removed" | "not_found"> {
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(socialConnections)
      .where(
        and(
          eq(socialConnections.userId, userId),
          eq(socialConnections.platform, provider),
        ),
      )
      .returning({ id: socialConnections.id });
    if (!removed.length) return "not_found";
    // Son doğrulanmış bağlantı gidince doğrulanmış rozeti düşer; onay durumu korunur.
    await applyConnections(tx, userId);
    return "removed";
  });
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
      await applyConnections(tx, row.userId);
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
