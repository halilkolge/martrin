"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPES,
  fieldErrors,
  signUpSchema,
} from "@/lib/auth-schemas";
import { safeNext } from "@/lib/safe-next";

import { FormMessage, GENERIC_ERROR, RATE_LIMIT_ERROR } from "./auth-shell";

const EMAIL_TAKEN =
  "Bu e-postayla bir hesap zaten var. Giriş yap ya da şifreni sıfırla.";

export function SignUpForm({ next }: { next?: string }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      accountType: form.get("accountType"),
    });
    setFormError(undefined);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const { error } = await authClient.signUp.email(parsed.data);
    setPending(false);
    if (error) {
      setFormError(
        error.status === 429
          ? RATE_LIMIT_ERROR
          : error.code?.startsWith("USER_ALREADY_EXISTS")
            ? EMAIL_TAKEN
            : GENERIC_ERROR,
      );
      return;
    }
    // next yoksa /panel hesap türüne göre açılış sayfasına yönlendirir (#122).
    router.push(next ? safeNext(next) : "/panel");
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <fieldset
        className="grid gap-2"
        aria-describedby={errors.accountType ? "account-type-error" : undefined}
      >
        <legend className="mb-1.5 font-display text-[15px] font-medium">
          Hesap türü
        </legend>
        {ACCOUNT_TYPES.map((type) => (
          <label
            key={type}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 has-[:checked]:border-ink has-[:checked]:bg-lime has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet"
          >
            <input
              type="radio"
              name="accountType"
              value={type}
              defaultChecked={type === "advertiser"}
              className="size-4 accent-ink"
            />
            {ACCOUNT_TYPE_LABELS[type]}
          </label>
        ))}
        {errors.accountType ? (
          <p id="account-type-error" className="text-[13px] text-bad">
            {errors.accountType}
          </p>
        ) : null}
      </fieldset>
      <Input
        label="Ad soyad ya da marka adı"
        name="name"
        autoComplete="name"
        error={errors.name}
      />
      <Input
        label="E-posta"
        name="email"
        type="email"
        autoComplete="email"
        error={errors.email}
      />
      <Input
        label="Şifre"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="En az 10 karakter."
        error={errors.password}
      />
      <Button type="submit" loading={pending} className="w-full">
        Hesap aç
      </Button>
    </form>
  );
}
