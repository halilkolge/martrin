"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { saveSpace } from "@/app/(panel)/panel/satici/alanlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { TYPE_LABELS } from "@/components/spaces/space-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formErrors } from "@/lib/influencer-profile-form";
import { SPACE_TYPES } from "@/lib/search-params";
import {
  FACINGS,
  spaceFields,
  spaceFormSchema,
  type SpaceFormInput,
} from "@/lib/space-form";

import { LocationPicker } from "./location-picker";

const PRINT_LABELS = {
  included: "Baskı dahil",
  extra: "Baskı ayrı ücretli",
  advertiser: "Reklam veren getirir",
} as const;

export function SpaceForm({
  spaceId,
  initial,
  justCreated = false,
}: {
  spaceId: string | null;
  initial: SpaceFormInput | null;
  justCreated?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(
    justCreated ? "Alan onaya gönderildi." : null,
  );

  // onSubmit: React 19 form action'ı hatada da alanları sıfırlar.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = spaceFormSchema.safeParse(spaceFields(formData));
    setMessage(null);
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveSpace(spaceId, formData);
        setErrors(result.errors ?? {});
        if (!result.savedId) return;
        if (spaceId) {
          setMessage("Alan kaydedildi.");
          router.refresh();
        } else {
          router.push(`/panel/satici/alanlar/${result.savedId}?gonderildi=1`);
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
      {message ? <FormMessage tone="success">{message}</FormMessage> : null}

      <Card tone="white" className="grid gap-4">
        <Input
          name="title"
          label="Alan adı"
          defaultValue={initial?.title ?? ""}
          error={errors.title}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            name="type"
            label="Tip"
            defaultValue={initial?.type ?? ""}
            error={errors.type}
          >
            <option value="">Seç</option>
            {SPACE_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
          <Select
            name="printOption"
            label="Baskı"
            defaultValue={initial?.printOption ?? ""}
            error={errors.printOption}
          >
            <option value="">Seç</option>
            {Object.entries(PRINT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            name="city"
            label="İl"
            defaultValue={initial?.city ?? ""}
            error={errors.city}
          />
          <Input
            name="district"
            label="İlçe"
            defaultValue={initial?.district ?? ""}
            error={errors.district}
          />
          <Input
            name="neighborhood"
            label="Mahalle (isteğe bağlı)"
            defaultValue={initial?.neighborhood ?? ""}
          />
        </div>
        <LocationPicker
          defaultLat={initial?.lat ?? ""}
          defaultLng={initial?.lng ?? ""}
          error={errors.location}
        />
      </Card>

      <Card tone="white" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            name="width"
            label="Genişlik (m)"
            inputMode="decimal"
            placeholder="12,5"
            defaultValue={initial?.width ?? ""}
            error={errors.width}
          />
          <Input
            name="height"
            label="Yükseklik (m)"
            inputMode="decimal"
            placeholder="4"
            defaultValue={initial?.height ?? ""}
            error={errors.height}
          />
          <Select
            name="facing"
            label="Yön (isteğe bağlı)"
            defaultValue={initial?.facing ?? ""}
            error={errors.facing}
          >
            <option value="">Seç</option>
            {FACINGS.map((facing) => (
              <option key={facing}>{facing}</option>
            ))}
          </Select>
        </div>
        <Input
          name="estDailyViews"
          label="Tahmini günlük görüntülenme"
          inputMode="numeric"
          placeholder="45.000"
          defaultValue={initial?.estDailyViews ?? ""}
          error={errors.estDailyViews}
        />
        <div className="flex flex-wrap gap-6">
          <Checkbox
            name="lit"
            label="Işıklı"
            defaultChecked={initial?.lit ?? false}
          />
          <Checkbox
            name="digital"
            label="Dijital ekran"
            defaultChecked={initial?.digital ?? false}
          />
        </div>
      </Card>

      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        {spaceId ? "Kaydet" : "Onaya gönder"}
      </Button>
    </form>
  );
}
