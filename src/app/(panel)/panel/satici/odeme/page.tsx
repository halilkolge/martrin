import type { Metadata } from "next";

import { PayoutForm } from "@/components/seller/payout-form";
import { Card } from "@/components/ui/card";
import { maskIban, PAYOUT_TYPES } from "@/lib/iban";
import { requireRole } from "@/server/auth/session";
import {
  getPayoutSummary,
  PAYOUT_ROLES,
  payoutsEnabled,
} from "@/server/payouts/accounts";

export const metadata: Metadata = {
  title: "Ödeme bilgileri | Martrin",
  robots: { index: false },
};

const TYPE_LABEL = Object.fromEntries(PAYOUT_TYPES) as Record<string, string>;
const moment = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

export default async function PayoutPage() {
  const user = await requireRole("/panel/satici/odeme");
  const seller = (PAYOUT_ROLES as readonly string[]).includes(user.role);
  const summary = seller ? await getPayoutSummary(user.id) : null;

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        Ödeme bilgileri
      </h1>
      <p className="-mt-3 text-muted">
        Kazancın, iş tamamlanıp emanetten çıktığında bu hesaba aktarılır.
        IBAN&apos;ın şifreli saklanır; ekranda yalnız son 4 hanesi görünür.
      </p>
      {!seller ? (
        <Card tone="white">
          <p className="text-muted">
            Ödeme bilgisi yalnız influencer ve alan sahibi hesapları içindir.
          </p>
        </Card>
      ) : !payoutsEnabled() ? (
        <Card tone="white">
          <p className="text-muted">
            Ödeme bilgisi kaydı şu an kapalı. Biraz sonra tekrar dene.
          </p>
        </Card>
      ) : (
        <>
          {summary ? (
            <Card tone="white" className="grid gap-1" data-payout-summary="">
              <h2 className="font-display text-[20px] font-medium">
                Kayıtlı hesap
              </h2>
              <p className="font-display tabular-nums">
                {maskIban(summary.last4)}
              </p>
              <p className="text-[14px] text-muted">
                {TYPE_LABEL[summary.payoutType]} · son değişiklik{" "}
                {moment.format(summary.updatedAt)}
              </p>
            </Card>
          ) : null}
          <PayoutForm current={summary?.payoutType ?? null} />
        </>
      )}
    </div>
  );
}
