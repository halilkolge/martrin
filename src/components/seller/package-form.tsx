"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { savePackage } from "@/app/(panel)/panel/satici/paketler/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatTRY } from "@/lib/format-try";
import { formErrors } from "@/lib/influencer-profile-form";
import { packageFields, packageFormSchema } from "@/lib/package-form";
import type { OwnPackage } from "@/server/influencers/owner";

export function PackageForm({
  item,
  justCreated = false,
}: {
  item: OwnPackage | null;
  justCreated?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(justCreated);

  // onSubmit: React 19 form action'ı hatada da alanları sıfırlar.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = packageFormSchema.safeParse(packageFields(formData));
    setSaved(false);
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await savePackage(item?.id ?? null, formData);
        setErrors(result.errors ?? {});
        if (!result.savedId) return;
        if (item) {
          setSaved(true);
          router.refresh();
        } else {
          router.push(`/panel/satici/paketler/${result.savedId}?kaydedildi=1`);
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
        <FormMessage tone="success">Paket kaydedildi.</FormMessage>
      ) : null}
      <Card tone="white" className="grid gap-4">
        <Input
          name="title"
          label="Başlık"
          placeholder="1 Reels"
          defaultValue={item?.title ?? ""}
          error={errors.title}
        />
        <Textarea
          name="description"
          label="İçerik"
          rows={3}
          defaultValue={item?.description ?? ""}
          error={errors.description}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            name="price"
            label="Fiyat (₺)"
            inputMode="decimal"
            placeholder="1.490"
            defaultValue={
              item ? formatTRY(item.priceKurus).replace("₺", "") : ""
            }
            error={errors.price}
          />
          <Input
            name="deliveryDays"
            label="Teslim süresi (gün)"
            inputMode="numeric"
            defaultValue={item?.deliveryDays ?? ""}
            error={errors.deliveryDays}
          />
        </div>
        <Checkbox
          name="active"
          label="Aktif (profilinde görünsün)"
          defaultChecked={item?.active ?? true}
        />
      </Card>
      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        Kaydet
      </Button>
    </form>
  );
}
