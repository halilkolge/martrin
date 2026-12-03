import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { users } from "./users";

export const adminUserAction = pgEnum("admin_user_action", [
  "role",
  "suspend",
  "unsuspend",
]);

/**
 * Yöneticinin kullanıcı üzerindeki işlemlerinin günlüğü (#135). Yalnız kimlik, işlem ve
 * rol/durum değerleri tutulur; şifre, oturum ya da kişisel veri yazılmaz.
 */
export const adminUserActions = pgTable(
  "admin_user_actions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    adminId: uuid("admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: adminUserAction("action").notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("admin_user_actions_created_idx").on(table.createdAt)],
);
