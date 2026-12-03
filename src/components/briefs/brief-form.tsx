"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { createBriefAction } from "@/app/ilanlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BRIEF_CHANNELS,
  BRIEF_CITIES,
  briefFields,
  briefFormSchema,
} from "@/lib/brief-form";
import { formErrors } from "@/lib/influencer-profile-form";

/** Yeni ilan formu (#34); doğrulama istemcide ve sunucuda aynı şemayla. */
export function BriefForm({ today }: { today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = briefFormSchema(today).safeParse(briefFields(formData));
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await createBriefAction(formData);
        setErrors(result.errors ?? {});
        if (result.savedId) router.push(`/ilanlar/${result.savedId}`);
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
      <Card tone="white" className="grid gap-4">
        <Input
          name="title"
          label="Başlık"
          placeholder="Ör. Kış kampanyası için yerel tanıtım"
          error={errors.title}
        />
        <Textarea
          name="description"
          label="Ne istiyorsun?"
          rows={4}
          hint="Hedef kitle, dönem, beklediğin içerik ya da alan türü."
          error={errors.description}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select name="city" label="Şehir" defaultValue="" error={errors.city}>
            <option value="" disabled>
              Seç
            </option>
            {BRIEF_CITIES.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </Select>
          <Input
            name="deadline"
            label="Son başvuru günü"
            type="date"
            min={today}
            error={errors.deadline}
          />
          <Input
            name="budgetMin"
            label="Bütçe alt sınır (₺)"
            inputMode="decimal"
            placeholder="25.000"
            error={errors.budgetMin}
          />
          <Input
            name="budgetMax"
            label="Bütçe üst sınır (₺)"
            inputMode="decimal"
            placeholder="50.000"
            error={errors.budgetMax}
          />
        </div>
        <fieldset
          className="grid gap-2"
          aria-describedby={errors.channels ? "channels-error" : undefined}
        >
          <legend className="mb-1 font-display text-sm font-medium">
            Kanallar
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {BRIEF_CHANNELS.map(([value, label]) => (
              <Checkbox
                key={value}
                name="channels"
                value={value}
                label={label}
              />
            ))}
          </div>
          {errors.channels ? (
            <p id="channels-error" className="text-[13px] text-bad">
              {errors.channels}
            </p>
          ) : null}
        </fieldset>
      </Card>
      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        İlanı yayınla
      </Button>
    </form>
  );
}
