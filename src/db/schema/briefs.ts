import {
  check,
  date,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { users } from "./users";

export const applicationStatus = pgEnum("brief_application_status", [
  "pending",
  "accepted",
  "rejected",
]);

/** Reklam verenin ilanı (#34): ihtiyacını yazar, satıcılar fiyatla başvurur. */
export const briefs = pgTable(
  "briefs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    advertiserId: uuid("advertiser_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    city: text("city").notNull(),
    channels: text("channels").array().notNull(),
    budgetMinKurus: integer("budget_min_kurus").notNull(),
    budgetMaxKurus: integer("budget_max_kurus").notNull(),
    // İstanbul takvim günü; bu gün dahil başvuru alınır.
    deadline: date("deadline", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "briefs_budget_check",
      sql`${table.budgetMinKurus} > 0 AND ${table.budgetMaxKurus} >= ${table.budgetMinKurus}`,
    ),
  ],
);

export const briefApplications = pgTable(
  "brief_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    briefId: uuid("brief_id")
      .notNull()
      .references(() => briefs.id, { onDelete: "cascade" }),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    priceKurus: integer("price_kurus").notNull(),
    message: text("message").notNull(),
    status: applicationStatus("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("brief_applications_brief_seller_idx").on(
      table.briefId,
      table.sellerId,
    ),
    check("brief_applications_price_check", sql`${table.priceKurus} > 0`),
  ],
);
