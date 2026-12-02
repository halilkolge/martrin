"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { removeProofAction } from "@/app/(panel)/panel/satici/profil/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { PLATFORMS } from "@/lib/influencer-options";
import type { Platform } from "@/lib/search-params";

const LABEL = Object.fromEntries(PLATFORMS) as Record<Platform, string>;

/**
 * Takipçi beyanı ekran görüntüleri (#138): API ile bağlanmayan platformlar için.
 * Görüntüleri yalnız influencer'ın kendisi ve yönetici görür.
 */
export function FollowerProofs({
  platforms,
  proofs,
}: {
  platforms: Platform[];
  proofs: { id: string; platform: Platform }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) {
      setMessage({ error: "Bir ekran görüntüsü seç." });
      return;
    }
    const target = event.currentTarget;
    startTransition(async () => {
      try {
        const response = await fetch("/api/takipci-kaniti", {
          method: "POST",
          body: form,
        });
        const body = (await response.json()) as { error?: string };
        if (!response.ok) {
          setMessage({ error: body.error ?? GENERIC_ERROR });
          return;
        }
        target.reset();
        setMessage({ ok: "Ekran görüntüsü yüklendi." });
        router.refresh();
      } catch {
        setMessage({ error: GENERIC_ERROR });
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      await removeProofAction(id);
      setMessage({ ok: "Ekran görüntüsü silindi." });
      router.refresh();
    });
  }

  if (!platforms.length && !proofs.length) return null;

  return (
    <Card tone="white" className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="font-display text-[20px] font-medium">Takipçi kanıtı</h2>
        <p className="text-[14px] text-muted">
          Hesabını bağlamadığın platformlarda takipçi sayının göründüğü ekran
          görüntüsünü yükle (PNG ya da JPEG, en çok 5 MB). Görüntüyü yalnız sen
          ve onayı yapan yönetici görür.
        </p>
      </div>
      {message.error ? (
        <FormMessage tone="error">{message.error}</FormMessage>
      ) : null}
      {message.ok ? (
        <FormMessage tone="success">{message.ok}</FormMessage>
      ) : null}
      {proofs.length ? (
        <ul className="grid gap-2">
          {proofs.map((proof) => (
            <li
              key={proof.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
            >
              <a
                href={`/api/takipci-kaniti/${proof.id}`}
                target="_blank"
                rel="noopener"
                className="underline"
              >
                {LABEL[proof.platform]} ekran görüntüsü
              </a>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => remove(proof.id)}
              >
                {LABEL[proof.platform]} görüntüsünü sil
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {platforms.length ? (
        <form
          noValidate
          onSubmit={onSubmit}
          className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-end"
        >
          <Select name="platform" label="Platform" defaultValue={platforms[0]}>
            {platforms.map((platform) => (
              <option key={platform} value={platform}>
                {LABEL[platform]}
              </option>
            ))}
          </Select>
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor="proof-file" className="text-sm font-medium">
              Ekran görüntüsü
            </label>
            <input
              id="proof-file"
              name="file"
              type="file"
              accept="image/png,image/jpeg"
              className="min-h-11 w-full min-w-0 rounded-2xl border border-line bg-white px-3 py-2 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
            />
          </div>
          <Button type="submit" loading={pending}>
            Yükle
          </Button>
        </form>
      ) : null}
    </Card>
  );
}
