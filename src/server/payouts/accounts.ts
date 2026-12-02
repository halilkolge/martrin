import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { payoutAccounts } from "@/db/schema/payouts";
import { formErrors } from "@/lib/influencer-profile-form";
import {
  payoutFormSchema,
  type PayoutFormInput,
  type PayoutType,
} from "@/lib/iban";
import { encryptToken, keyFromEnv } from "@/server/social/token-crypto";

// Satıcı ödeme bilgisi (#141). Tam IBAN yalnız şifreli yazılır; okuma tarafı yalnız son 4 haneyi
// döndürür. Çözme, ödeme sağlayıcısına aktarım işiyle (#42) eklenecek.

const KEY_NAME = "PAYOUT_DATA_KEY";
export const PAYOUT_ROLES = ["influencer", "space_owner"] as const;

export function payoutsEnabled(): boolean {
  return keyFromEnv(KEY_NAME) !== null;
}

export type PayoutSummary = {
  payoutType: PayoutType;
  last4: string;
  updatedAt: Date;
};

export async function getPayoutSummary(
  userId: string,
): Promise<PayoutSummary | null> {
  const [row] = await db
    .select({
      payoutType: payoutAccounts.payoutType,
      last4: payoutAccounts.ibanLast4,
      updatedAt: payoutAccounts.updatedAt,
    })
    .from(payoutAccounts)
    .where(eq(payoutAccounts.userId, userId));
  return row ?? null;
}

export type SavePayoutResult =
  | { status: "saved" }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "forbidden" | "disabled" };

/**
 * Ödeme bilgisini kaydeder. `verifyPassword` oturumdaki kullanıcının şifresini doğrular:
 * oturumu ele geçiren biri ödemeyi kendi hesabına yönlendiremesin.
 */
export async function savePayoutAccount(
  viewer: { id: string; role: string },
  input: PayoutFormInput,
  verifyPassword: (password: string) => Promise<boolean>,
): Promise<SavePayoutResult> {
  if (!(PAYOUT_ROLES as readonly string[]).includes(viewer.role))
    return { status: "forbidden" };
  const key = keyFromEnv(KEY_NAME);
  if (!key) return { status: "disabled" };
  const parsed = payoutFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  if (!(await verifyPassword(parsed.data.password)))
    return {
      status: "invalid",
      errors: {
        password: "Şifre yanlış. Hesabına giriş yaptığın şifreyi yaz.",
      },
    };
  const values = {
    payoutType: parsed.data.payoutType,
    ibanEncrypted: encryptToken(parsed.data.iban, key),
    ibanLast4: parsed.data.iban.slice(-4),
    updatedAt: new Date(),
  };
  await db
    .insert(payoutAccounts)
    .values({ userId: viewer.id, ...values })
    .onConflictDoUpdate({ target: payoutAccounts.userId, set: values });
  return { status: "saved" };
}
