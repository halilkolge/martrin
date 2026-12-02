"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { savePayoutAction } from "@/app/(panel)/panel/satici/odeme/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formErrors } from "@/lib/influencer-profile-form";
import { PAYOUT_TYPES, payoutFormSchema, type PayoutType } from "@/lib/iban";

/** Ödeme türü ve IBAN formu (#141). IBAN alanı her seferinde boş gelir; kayıtlı IBAN gösterilmez. */
export function PayoutForm({ current }: { current: PayoutType | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    const formData = new FormData(target);
    const text = (key: string) => String(formData.get(key) ?? "");
    const parsed = payoutFormSchema.safeParse({
      payoutType: text("payoutType"),
      iban: text("iban"),
      password: text("password"),
    });
    setSaved(false);
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await savePayoutAction(formData);
        setErrors(result.errors ?? {});
        if (result.saved) {
          target.reset();
          setSaved(true);
          router.refresh();
        }
      } catch {
        setErrors({ form: GENERIC_ERROR });
      }
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-6">
      {errors.form ? (
        <FormMessage tone="error">{errors.form}</FormMessage>
      ) : null}
      {saved ? (
        <FormMessage tone="success">Ödeme bilgilerin kaydedildi.</FormMessage>
      ) : null}
      <Card tone="white" className="grid gap-4">
        <Select
          name="payoutType"
          label="Ödeme türü"
          defaultValue={current ?? ""}
          error={errors.payoutType}
        >
          <option value="" disabled>
            Seç
          </option>
          {PAYOUT_TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Input
          name="iban"
          label="IBAN"
          autoComplete="off"
          inputMode="text"
          placeholder="TR00 0000 0000 0000 0000 0000 00"
          hint="TR ile başlayan 26 karakter. Hesap senin adına olmalı."
          error={errors.iban}
        />
        <Input
          name="password"
          type="password"
          label="Şifren"
          autoComplete="current-password"
          hint="Değişikliği onaylamak için giriş şifreni yaz."
          error={errors.password}
        />
      </Card>
      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        Kaydet
      </Button>
    </form>
  );
}
