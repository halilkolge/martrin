"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { applyAction } from "@/app/ilanlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applicationFields, applicationFormSchema } from "@/lib/brief-form";
import { formErrors } from "@/lib/influencer-profile-form";

/** Satıcının ilana başvurusu (prototip: "Teklif ver"). */
export function ApplicationForm({ briefId }: { briefId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = applicationFormSchema.safeParse(applicationFields(formData));
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await applyAction(briefId, formData);
        setErrors(result.errors ?? {});
        if (result.savedId) router.refresh();
      } catch {
        setErrors({ form: GENERIC_ERROR });
      }
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-3">
      <h2 className="font-display text-[20px] font-medium">Başvur</h2>
      {errors.form ? (
        <FormMessage tone="error">{errors.form}</FormMessage>
      ) : null}
      <Input
        name="price"
        label="Fiyatın (₺)"
        inputMode="decimal"
        placeholder="15.000"
        error={errors.price}
      />
      <Textarea
        name="message"
        label="Ne sunuyorsun?"
        rows={3}
        placeholder="Ör. 2 Reels + 3 Story ya da 1 hafta billboard"
        error={errors.message}
      />
      <Button type="submit" loading={pending}>
        Başvuruyu gönder
      </Button>
    </form>
  );
}
