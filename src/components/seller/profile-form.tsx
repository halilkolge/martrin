"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { saveProfile } from "@/app/(panel)/panel/satici/profil/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CITIES,
  GENDERS,
  NICHES,
  PLATFORMS,
  SKILLS,
} from "@/lib/influencer-options";
import {
  formErrors,
  profileFields,
  profileFormSchema,
  suggestHandle,
} from "@/lib/influencer-profile-form";
import type { OwnProfile } from "@/server/influencers/owner";
import type { ConnectionView } from "@/server/social/connections";

export function ProfileForm({
  profile,
  connections = [],
}: {
  profile: OwnProfile | null;
  /** API ile bağlı hesaplar: bu platformlar formda düzenlenmez (#132). */
  connections?: ConnectionView[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [threshold, setThreshold] = useState<number>();
  const platformOf = new Map(profile?.platforms.map((p) => [p.platform, p]));
  const verified = new Map(
    connections
      .filter((c) => c.followers !== null)
      .map((c) => [c.platform as string, c]),
  );
  const suggested =
    connections.map((c) => suggestHandle(c.username)).find(Boolean) ?? "";

  // onSubmit: React 19 form action'ı hatada da alanları sıfırlar.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = profileFormSchema.safeParse(
      profileFields(formData, !profile),
    );
    setSaved(false);
    if (!parsed.success) {
      setErrors(formErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveProfile(formData);
        setErrors(result.errors ?? {});
        setSaved(Boolean(result.saved));
        setThreshold(result.belowThreshold);
        if (result.saved) router.refresh();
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
      {saved && threshold !== undefined ? (
        <FormMessage tone="error">
          Profil kaydedildi ama henüz onaya gönderilmedi: toplam takipçin en az{" "}
          {threshold.toLocaleString("tr-TR")} olmalı.
        </FormMessage>
      ) : null}
      {saved && threshold === undefined ? (
        <FormMessage tone="success">Profil kaydedildi.</FormMessage>
      ) : null}

      <Card tone="white" className="grid gap-4">
        {profile ? null : (
          <Input
            name="handle"
            label="Kullanıcı adı"
            hint="Profil adresin olur: martrin/influencer/kullanici.adi. Sonradan değiştirilemez."
            autoComplete="off"
            defaultValue={suggested}
            error={errors.handle}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            name="city"
            label="Şehir"
            defaultValue={profile?.city ?? ""}
            error={errors.city}
          >
            <option value="">Seç</option>
            {CITIES.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </Select>
          <Select
            name="niche"
            label="Kategori"
            defaultValue={profile?.niche ?? ""}
            error={errors.niche}
          >
            <option value="">Seç</option>
            {NICHES.map((niche) => (
              <option key={niche}>{niche}</option>
            ))}
          </Select>
          <Select
            name="gender"
            label="Cinsiyet"
            defaultValue={profile?.gender ?? ""}
            error={errors.gender}
          >
            <option value="">Seç</option>
            {GENDERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <Textarea
          name="bio"
          label="Biyografi"
          rows={4}
          defaultValue={profile?.bio ?? ""}
          error={errors.bio}
        />
        <fieldset className="grid gap-2">
          <legend className="font-display text-sm font-medium">
            İçerik türleri
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SKILLS.map((skill) => (
              <Checkbox
                key={skill}
                name="skills"
                value={skill}
                label={skill}
                defaultChecked={profile?.skills.includes(skill)}
              />
            ))}
          </div>
          {errors.skills ? (
            <p role="alert" className="text-sm text-bad">
              {errors.skills}
            </p>
          ) : null}
        </fieldset>
      </Card>

      <Card tone="white" className="grid gap-4">
        <h2 className="font-display text-[20px] font-medium">Platformlar</h2>
        {PLATFORMS.map(([platform, label]) => {
          const current = platformOf.get(platform);
          const connected = verified.get(platform);
          if (connected)
            return (
              <div
                key={platform}
                data-verified-platform={platform}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4 last:border-0 last:pb-0"
              >
                <b>{label}</b>
                <span className="text-[14px]">
                  API ile doğrulandı
                  {connected.username
                    ? ` · @${connected.username.replace(/^@/, "")}`
                    : ""}{" "}
                  · {connected.followers?.toLocaleString("tr-TR")} takipçi
                </span>
              </div>
            );
          return (
            <div
              key={platform}
              className="grid items-start gap-3 border-b border-line pb-4 last:border-0 last:pb-0 sm:grid-cols-[140px_minmax(0,1fr)_160px]"
            >
              <Checkbox
                name={`platform.${platform}.enabled`}
                label={label}
                defaultChecked={Boolean(current)}
                containerClassName="pt-2"
              />
              <Input
                name={`platform.${platform}.url`}
                type="url"
                inputMode="url"
                label={
                  <>
                    Bağlantı<span className="sr-only"> · {label}</span>
                  </>
                }
                placeholder="https://"
                defaultValue={current?.url ?? ""}
                error={errors[`platform.${platform}.url`]}
              />
              <Input
                name={`platform.${platform}.followers`}
                inputMode="numeric"
                label={
                  <>
                    Takipçi<span className="sr-only"> · {label}</span>
                  </>
                }
                defaultValue={
                  current ? current.followers.toLocaleString("tr-TR") : ""
                }
                error={errors[`platform.${platform}.followers`]}
              />
            </div>
          );
        })}
      </Card>

      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        Kaydet
      </Button>
    </form>
  );
}
