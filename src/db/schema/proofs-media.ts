import {
  customType,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { socialPlatform } from "./influencers";
import { users } from "./users";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/**
 * Takipçi beyanı ekran görüntüleri (#138). Dosya depolama seçilene kadar veritabanında;
 * yalnız sahibi ve yönetici okuyabilir. Kullanıcı + platform başına bir görüntü.
 */
export const followerProofs = pgTable(
  "follower_proofs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: socialPlatform("platform").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("follower_proofs_user_platform_idx").on(
      table.userId,
      table.platform,
    ),
  ],
);
