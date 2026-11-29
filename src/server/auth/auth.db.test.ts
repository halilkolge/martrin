import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { accounts, users } from "@/db/schema";
import { auth } from "@/lib/auth";

const PASSWORD = "Gizli-Sifre-2026";
const createdEmails: string[] = [];

// İstemcinin göndereceği ham HTTP isteğini taklit eder; tip denetimi olmadan rol alanı da gönderilebilir.
function signUpRequest(body: Record<string, string>) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("auth (e-posta + şifre)", () => {
  it("kayıtta gönderilen rolü yok sayar, e-postayı küçültür, şifreyi özetler", async () => {
    const email = `Test.${randomUUID()}@Ornek.test`;
    createdEmails.push(email.toLowerCase());

    const response = await signUpRequest({
      name: "Deneme Marka",
      email,
      password: PASSWORD,
      role: "admin",
    });
    expect(response.status).toBe(200);

    const [user] = await db
      .select({ id: users.id, role: users.role, email: users.email })
      .from(users)
      .where(eq(users.email, email.toLowerCase()));
    expect(user).toMatchObject({
      role: "advertiser",
      email: email.toLowerCase(),
    });
    if (!user) return;

    const [account] = await db
      .select({ password: accounts.password, providerId: accounts.providerId })
      .from(accounts)
      .where(eq(accounts.userId, user.id));
    expect(account?.providerId).toBe("credential");
    expect(account?.password).toBeTruthy();
    expect(account?.password).not.toContain(PASSWORD);
  });

  it("kısa şifreyle kaydı reddeder ve kullanıcı oluşturmaz", async () => {
    const email = `kisa.${randomUUID()}@ornek.test`;
    const response = await signUpRequest({
      name: "Kısa Şifre",
      email,
      password: "123456789",
    });
    expect(response.status).toBe(400);
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    expect(rows).toHaveLength(0);
  });

  afterAll(async () => {
    for (const email of createdEmails) {
      await db.delete(users).where(eq(users.email, email));
    }
    await sql.end();
  });
});
