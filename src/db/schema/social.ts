import {
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { socialPlatform } from "./influencers";
import { users } from "./users";

/**
 * Influencer'ın platform hesabına OAuth bağlantısı (#21). Erişim ve yenileme anahtarları
 * yalnız şifreli tutulur (AES-256-GCM, SOCIAL_TOKEN_KEY); düz metin anahtar saklanmaz.
 */
export const socialConnections = pgTable(
  "social_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: socialPlatform("platform").notNull(),
    // Platformdaki hesap kimliği ve adı (ör. YouTube kanal kimliği, Instagram kullanıcı adı).
    externalId: text("external_id").notNull(),
    username: text("username"),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token"),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    followers: integer("followers"),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("social_connections_user_platform_unique").on(
      table.userId,
      table.platform,
    ),
    // Aynı platform hesabı yalnız bir kullanıcıya doğrulanır.
    unique("social_connections_platform_external_unique").on(
      table.platform,
      table.externalId,
    ),
  ],
);
