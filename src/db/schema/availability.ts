import {
  check,
  date,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { spaces } from "./spaces";
import { users } from "./users";

export const spaceBlockKind = pgEnum("space_block_kind", ["blocked", "option"]);

/**
 * Alanın takvimde tutulan günleri (#25): alan sahibinin elle bloke ettiği ya da
 * reklam verenin opsiyon koyduğu aralıklar. Tarihler İstanbul takvim günüdür, bitiş dahil.
 * Aynı alanda örtüşme, göçteki EXCLUDE kısıtıyla veritabanında engellenir.
 */
export const spaceBlocks = pgTable(
  "space_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    kind: spaceBlockKind("kind").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    // Yalnız opsiyonda dolu; süresi geçen opsiyon yok sayılır.
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "space_blocks_dates_check",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
    check(
      "space_blocks_expiry_check",
      sql`(${table.kind} = 'option') = (${table.expiresAt} IS NOT NULL)`,
    ),
  ],
);
