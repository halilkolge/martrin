import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { users } from "@/db/schema/users";
import { auth } from "@/lib/auth";

// Kayıtta rol yalnız izinli üç hesap türünden biri olabilir; başka her istek reklam veren açar (#125).
const created: string[] = [];

async function signUp(extra: Record<string, unknown>) {
  const email = `kayit.${randomUUID()}@ornek.test`;
  created.push(email);
  const response = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.201.${created.length}.1`,
      },
      body: JSON.stringify({
        name: "Kayıt Deneme",
        email,
        password: "Kayit-Testi-2026",
        ...extra,
      }),
    }),
  );
  const [row] = await db
    .select({ role: users.role })
    .from(users)
    .where(inArray(users.email, [email]));
  return { status: response.status, role: row?.role ?? null };
}

describe("kayıtta hesap türü (#125)", () => {
  it.each([
    ["advertiser", "advertiser"],
    ["influencer", "influencer"],
    ["space_owner", "space_owner"],
  ])("%s seçen hesap %s olur", async (accountType, role) => {
    expect(await signUp({ accountType })).toEqual({ status: 200, role });
  });

  it.each([
    [{}],
    [{ accountType: "admin" }],
    [{ accountType: "agency" }],
    [{ accountType: ["influencer"] }],
    [{ role: "admin" }],
  ])("izinsiz istek %j reklam veren açar", async (extra) => {
    expect(await signUp(extra)).toEqual({ status: 200, role: "advertiser" });
  });

  it("role alanı hesap türünü ezemez", async () => {
    expect(await signUp({ role: "admin", accountType: "influencer" })).toEqual({
      status: 200,
      role: "influencer",
    });
  });
});

afterAll(async () => {
  if (created.length)
    await db.delete(users).where(inArray(users.email, created));
  await sql.end();
});
