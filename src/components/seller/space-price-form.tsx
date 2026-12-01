"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { savePrices } from "@/app/(panel)/panel/satici/alanlar/[id]/fiyatlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { UNIT_LABELS } from "@/components/spaces/space-detail-sections";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { formatTRY } from "@/lib/format-try";
import {
  PRICE_UNITS,
  spacePriceErrors,
  spacePriceFields,
  spacePriceFormSchema,
} from "@/lib/space-price-form";
import type { OwnedSpace } from "@/server/spaces/owner";

type Status = { errors: Record<string, string>; saved: boolean };

export function SpacePriceForm({ space }: { space: OwnedSpace }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>({ errors: {}, saved: false });
  const priceOf = new Map(space.prices.map((p) => [p.unit, p.priceKurus]));
  const units = PRICE_UNITS.filter((unit) => unit !== "spot" || space.digital);

  // Form `action` yerine onSubmit: React 19 action'dan sonra alanları sıfırlar, hata olsa bile.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = spacePriceFormSchema.safeParse({
      ...spacePriceFields(formData),
      digital: space.digital,
    });
    if (!parsed.success) {
      setStatus({ errors: spacePriceErrors(parsed.error), saved: false });
      return;
    }
    startTransition(async () => {
      try {
        const result = await savePrices(space.id, formData);
        setStatus({
          errors: result.errors ?? {},
          saved: Boolean(result.saved),
        });
        if (result.saved) router.refresh();
      } catch {
        setStatus({ errors: { form: GENERIC_ERROR }, saved: false });
      }
    });
  }

  const { errors } = status;
  const formError = errors.form ?? errors.units;

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-6">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      {status.saved ? (
        <FormMessage tone="success">Fiyatlar kaydedildi.</FormMessage>
      ) : null}

      <Card tone="white" className="grid gap-4">
        {units.map((unit) => {
          const current = priceOf.get(unit);
          return (
            <div
              key={unit}
              className="grid items-start gap-3 border-b border-line pb-4 last:border-0 last:pb-0 sm:grid-cols-[160px_minmax(0,1fr)]"
            >
              <Checkbox
                name={`enabled.${unit}`}
                label={UNIT_LABELS[unit]}
                defaultChecked={current !== undefined}
                containerClassName="pt-2"
              />
              <Input
                name={`price.${unit}`}
                inputMode="decimal"
                autoComplete="off"
                label={
                  <>
                    Fiyat (₺)
                    <span className="sr-only"> · {UNIT_LABELS[unit]}</span>
                  </>
                }
                placeholder="1.490"
                defaultValue={
                  current === undefined
                    ? ""
                    : formatTRY(current).replace("₺", "")
                }
                error={errors[`price.${unit}`]}
              />
            </div>
          );
        })}
      </Card>

      {space.digital ? (
        <Card tone="white" className="grid gap-4 sm:grid-cols-2">
          <Input
            name="spotSeconds"
            inputMode="numeric"
            label="Spot süresi (saniye)"
            defaultValue={space.spotSeconds ?? ""}
            error={errors.spotSeconds}
          />
          <Input
            name="spotsPerHour"
            inputMode="numeric"
            label="Saatlik gösterim"
            defaultValue={space.spotsPerHour ?? ""}
            error={errors.spotsPerHour}
          />
        </Card>
      ) : null}

      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        Kaydet
      </Button>
    </form>
  );
}
