import { randomBytes, randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { payoutAccounts } from "@/db/schema/payouts";
import { users } from "@/db/schema/users";
import { decryptToken } from "@/server/social/token-crypto";

import { getPayoutSummary, savePayoutAccount } from "./accounts";

// IBAN kayıt kuruluşunun Türkiye örneği; gerçek hesap değil.
const IBAN = "TR330006100519786457841326";
const KEY = randomBytes(32);
const created: string[] = [];
let sellerId = "";
const ok = async () => true;
const wrong = async () => false;
const input = { payoutType: "individual", iban: IBAN, password: "x" };

beforeAll(async () => {
  vi.stubEnv("PAYOUT_DATA_KEY", KEY.toString("base64"));
  const [row] = await db
    .insert(users)
    .values({
      email: `odeme.${randomUUID().slice(0, 8)}@ornek.test`,
      role: "space_owner",
      displayName: "Ödeme Deneme",
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Kullanıcı eklenemedi.");
  sellerId = row.id;
  created.push(row.id);
});

describe("ödeme bilgileri (#141)", () => {
  it("IBAN şifreli saklanır, okuma yalnız son 4 haneyi verir", async () => {
    const seller = { id: sellerId, role: "space_owner" };
    expect(await savePayoutAccount(seller, input, ok)).toEqual({
      status: "saved",
    });
    const [row] = await db
      .select()
      .from(payoutAccounts)
      .where(eq(payoutAccounts.userId, sellerId));
    expect(row?.ibanEncrypted).not.toContain(IBAN);
    expect(row?.ibanEncrypted).not.toContain(IBAN.slice(4, 12));
    expect(decryptToken(row?.ibanEncrypted ?? "", KEY)).toBe(IBAN);
    const summary = await getPayoutSummary(sellerId);
    expect(summary).toMatchObject({ payoutType: "individual", last4: "1326" });
    expect(JSON.stringify(summary)).not.toContain(IBAN);

    // Güncelleme aynı satırı değiştirir.
    expect(
      await savePayoutAccount(
        seller,
        { ...input, payoutType: "exemption" },
        ok,
      ),
    ).toEqual({ status: "saved" });
    expect((await getPayoutSummary(sellerId))?.payoutType).toBe("exemption");
  });

  it("yanlış şifre, geçersiz IBAN, yanlış rol ve anahtarsız ortam kaydetmez", async () => {
    const seller = { id: sellerId, role: "space_owner" };
    expect(await savePayoutAccount(seller, input, wrong)).toEqual({
      status: "invalid",
      errors: {
        password: "Şifre yanlış. Hesabına giriş yaptığın şifreyi yaz.",
      },
    });
    expect(
      await savePayoutAccount(seller, { ...input, iban: "TR00" }, ok),
    ).toMatchObject({
      status: "invalid",
      errors: { iban: expect.any(String) },
    });
    expect(
      await savePayoutAccount({ id: sellerId, role: "advertiser" }, input, ok),
    ).toEqual({ status: "forbidden" });

    vi.stubEnv("PAYOUT_DATA_KEY", "");
    try {
      expect(await savePayoutAccount(seller, input, ok)).toEqual({
        status: "disabled",
      });
    } finally {
      vi.stubEnv("PAYOUT_DATA_KEY", KEY.toString("base64"));
    }
  });
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (created.length) await db.delete(users).where(inArray(users.id, created));
  await sql.end();
});
