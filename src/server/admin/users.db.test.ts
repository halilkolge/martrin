import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { adminUserActions } from "@/db/schema/admin";
import { sessions } from "@/db/schema/auth";
import { users } from "@/db/schema/users";
import { auth } from "@/lib/auth";

import { changeRole, listUserActions, listUsers, setSuspended } from "./users";

const PASSWORD = "Yonetim-Testi-2026";
const tag = randomUUID().slice(0, 8);
const created: string[] = [];
let adminId = "";
let userId = "";
let userEmail = "";

function authRequest(path: string, body: Record<string, string>) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.202.${created.length}.${Math.floor(Math.random() * 250) + 1}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function signUp(email: string) {
  const response = await authRequest("sign-up/email", {
    name: "Yönetim Deneme",
    email,
    password: PASSWORD,
  });
  expect(response.status).toBe(200);
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (!row) throw new Error("Kullanıcı eklenemedi.");
  created.push(row.id);
  return row.id;
}

beforeAll(async () => {
  adminId = await signUp(`yonetici.${tag}@ornek.test`);
  await db.update(users).set({ role: "admin" }).where(eq(users.id, adminId));
  userEmail = `kullanici.${tag}@ornek.test`;
  userId = await signUp(userEmail);
});

describe("kullanıcı yönetimi (#135)", () => {
  it("e-posta ya da ada göre arar, role göre süzer", async () => {
    expect(
      (await listUsers({ q: `kullanici.${tag}` })).map((u) => u.id),
    ).toEqual([userId]);
    expect(await listUsers({ q: `kullanici.${tag}`, role: "admin" })).toEqual(
      [],
    );
    // Joker karakterler düz metin sayılır.
    expect(await listUsers({ q: "%_%" })).toEqual([]);
  });

  it("rol değiştirir ve günlüğe yazar; kendine ve geçersiz role izin vermez", async () => {
    expect(await changeRole(adminId, userId, "influencer")).toBe("done");
    expect(await changeRole(adminId, userId, "influencer")).toBe("unchanged");
    expect(await changeRole(adminId, userId, "superadmin")).toBe("invalid");
    expect(await changeRole(adminId, adminId, "advertiser")).toBe("self");
    expect(await changeRole(adminId, randomUUID(), "agency")).toBe("not_found");
    const [log] = await listUserActions(1);
    expect(log).toMatchObject({
      userEmail,
      action: "role",
      fromValue: "advertiser",
      toValue: "influencer",
    });
  });

  it("son aktif yönetici düşürülemez ve askıya alınamaz", async () => {
    // Diğer yöneticiler (seed dahil) geçici olarak askıda: test yöneticisi tek aktif yönetici.
    const others = await db
      .update(users)
      .set({ suspendedAt: new Date() })
      .where(eq(users.role, "admin"))
      .returning({ id: users.id });
    try {
      await db
        .update(users)
        .set({ suspendedAt: null })
        .where(eq(users.id, adminId));
      expect(await changeRole(adminId, userId, "admin")).toBe("done");
      // İki aktif yönetici: biri diğerini düşürebilir.
      expect(await changeRole(userId, adminId, "advertiser")).toBe("done");
      expect(await changeRole(adminId, userId, "advertiser")).toBe(
        "last_admin",
      );
      expect(await setSuspended(adminId, userId, true)).toBe("last_admin");
    } finally {
      await db
        .update(users)
        .set({ suspendedAt: null })
        .where(
          inArray(
            users.id,
            others.map((o) => o.id),
          ),
        );
      await db
        .update(users)
        .set({ role: "admin" })
        .where(eq(users.id, adminId));
      await db
        .update(users)
        .set({ role: "advertiser" })
        .where(eq(users.id, userId));
    }
  });

  it("askıya alınan kullanıcının oturumları kapanır ve giriş yapamaz", async () => {
    const before = await authRequest("sign-in/email", {
      email: userEmail,
      password: PASSWORD,
    });
    expect(before.status).toBe(200);

    expect(await setSuspended(adminId, userId, true)).toBe("done");
    expect(await setSuspended(adminId, userId, true)).toBe("unchanged");
    expect(await setSuspended(adminId, adminId, true)).toBe("self");
    expect(
      await db.select().from(sessions).where(eq(sessions.userId, userId)),
    ).toEqual([]);

    const blocked = await authRequest("sign-in/email", {
      email: userEmail,
      password: PASSWORD,
    });
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toMatchObject({ code: "ACCOUNT_SUSPENDED" });

    expect(await setSuspended(adminId, userId, false)).toBe("done");
    const after = await authRequest("sign-in/email", {
      email: userEmail,
      password: PASSWORD,
    });
    expect(after.status).toBe(200);

    const actions = await db
      .select({ action: adminUserActions.action })
      .from(adminUserActions)
      .where(eq(adminUserActions.userId, userId));
    expect(actions.map((a) => a.action)).toEqual(
      expect.arrayContaining(["suspend", "unsuspend"]),
    );
  });
});

afterAll(async () => {
  if (created.length) await db.delete(users).where(inArray(users.id, created));
  await sql.end();
});
