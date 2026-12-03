import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

export const payoutType = pgEnum("payout_type", ["individual", "exemption"]);

/**
 * Satıcının ödeme bilgisi (#141). IBAN AES-256-GCM ile şifreli (PAYOUT_DATA_KEY); ekranda yalnız
 * son 4 hane gösterilir. Ödeme sağlayıcısı seçilince alt üye işyeri kaydına aktarılır (#42).
 */
export const payoutAccounts = pgTable("payout_accounts", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  payoutType: payoutType("payout_type").notNull(),
  ibanEncrypted: text("iban_encrypted").notNull(),
  ibanLast4: text("iban_last4").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
