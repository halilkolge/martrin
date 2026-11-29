import { afterAll, describe, expect, it } from "vitest";

import { sql } from "@/db/client";
import { TEST_USER_PASSWORD, testUserRows } from "@/db/seed-data";
import { auth } from "@/lib/auth";

// Seed'in (pnpm db:seed) eklediği rol test hesapları gerçekten giriş yapabilmeli (#109).
function signIn(email: string, password: string) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Her hesap ayrı hız sınırı kovasında: testler birbirinin denemesini tüketmesin.
        "x-forwarded-for": `10.200.0.${email.length}`,
      },
      body: JSON.stringify({ email, password }),
    }),
  );
}

describe("rol test hesapları", () => {
  it.each(testUserRows)(
    "%s şifreyle giriş yapar ve rolü %s",
    async (email, role) => {
      const response = await signIn(email, TEST_USER_PASSWORD);
      expect(response.status).toBe(200);
      const body = (await response.json()) as { user: { role: string } };
      expect(body.user.role).toBe(role);
    },
  );

  it("yanlış şifreyi reddeder", async () => {
    const [email] = testUserRows[0];
    const response = await signIn(email, "yanlis-sifre-123");
    expect(response.status).toBe(401);
  });

  afterAll(async () => {
    await sql.end();
  });
});
