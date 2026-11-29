import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";

import { db } from "./client";
import { accounts } from "./schema/auth";
import { users } from "./schema/users";
import { TEST_USER_PASSWORD, testUserRows } from "./seed-data";

/**
 * Her rol için e-posta + şifreyle giriş yapabilen test hesabı ekler (#109).
 * Production'da çalışmaz; canlıya çıkmadan kaldırılacak (#73).
 */
export async function seedTestUsers(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.warn("NODE_ENV=production: rol test hesapları oluşturulmadı.");
    return;
  }
  const passwordHash = await hashPassword(TEST_USER_PASSWORD);
  for (const [email, role, displayName] of testUserRows) {
    await db
      .insert(users)
      .values({ email, role, displayName, emailVerified: true })
      .onConflictDoNothing();
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (!user) throw new Error(`Test hesabı oluşturulamadı: ${email}`);
    const existing = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, user.id),
          eq(accounts.providerId, "credential"),
        ),
      );
    if (!existing.length) {
      await db.insert(accounts).values({
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: passwordHash,
      });
    }
  }
}
