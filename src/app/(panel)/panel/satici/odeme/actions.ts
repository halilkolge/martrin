"use server";

import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { requireRole } from "@/server/auth/session";
import { savePayoutAccount } from "@/server/payouts/accounts";

export type PayoutActionState = {
  errors?: Record<string, string>;
  saved?: boolean;
};

/** Ödeme bilgisini kaydeder (#141); oturumdaki kullanıcının şifresi yeniden doğrulanır. */
export async function savePayoutAction(
  formData: FormData,
): Promise<PayoutActionState> {
  const user = await requireRole("/panel/satici/odeme");
  const requestHeaders = await headers();
  const text = (key: string) => String(formData.get(key) ?? "");
  const result = await savePayoutAccount(
    user,
    {
      payoutType: text("payoutType"),
      iban: text("iban"),
      password: text("password"),
    },
    async (password) => {
      try {
        await auth.api.verifyPassword({
          body: { password },
          headers: requestHeaders,
        });
        return true;
      } catch {
        return false;
      }
    },
  );
  if (result.status === "saved") return { saved: true };
  if (result.status === "invalid") return { errors: result.errors };
  return {
    errors: {
      form:
        result.status === "disabled"
          ? "Ödeme bilgisi kaydı şu an kapalı. Biraz sonra tekrar dene."
          : "Ödeme bilgisi yalnız influencer ve alan sahibi hesapları içindir.",
    },
  };
}
