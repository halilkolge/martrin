"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { saveSettingsAction } from "@/app/(panel)/yonetim/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatTRY } from "@/lib/format-try";
import { SETTINGS, type Settings } from "@/lib/platform-settings";

/** Prototip: Admin.tsx ayar satırları (komisyon hariç, #43). */
export function SettingsPanel({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await saveSettingsAction(formData);
        setErrors(result.errors ?? {});
        if (result.changed === undefined) return;
        setMessage(result.changed ? "Ayarlar kaydedildi." : "Değişiklik yok.");
        router.refresh();
      } catch {
        setErrors({ form: GENERIC_ERROR });
      }
    });
  }

  return (
    <Card tone="white" className="grid content-start gap-3">
      <h2 className="font-display text-[20px] font-medium">
        Platform ayarları
      </h2>
      <form noValidate onSubmit={onSubmit} className="grid gap-3">
        {errors.form ? (
          <FormMessage tone="error">{errors.form}</FormMessage>
        ) : null}
        <div aria-live="polite">
          {message ? <FormMessage tone="success">{message}</FormMessage> : null}
        </div>
        <Input
          name="minFollowers"
          label={SETTINGS.minFollowers.label}
          inputMode="numeric"
          defaultValue={settings.minFollowers.toLocaleString("tr-TR")}
          error={errors.minFollowers}
        />
        <Input
          name="proofAutoApproveHours"
          label={`${SETTINGS.proofAutoApproveHours.label} (saat)`}
          inputMode="numeric"
          defaultValue={settings.proofAutoApproveHours}
          error={errors.proofAutoApproveHours}
        />
        <Input
          name="fieldInspectionFee"
          label={`${SETTINGS.fieldInspectionFeeKurus.label} (₺)`}
          inputMode="decimal"
          defaultValue={formatTRY(settings.fieldInspectionFeeKurus).replace(
            "₺",
            "",
          )}
          error={errors.fieldInspectionFee}
        />
        <p className="text-[13px] text-muted">
          Kategori bazlı komisyon oranları ayrı bir işte gelecek.
        </p>
        <Button type="submit" loading={pending} className="w-full sm:w-fit">
          Kaydet
        </Button>
      </form>
    </Card>
  );
}
