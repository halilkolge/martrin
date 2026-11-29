"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, signUpSchema } from "@/lib/auth-schemas";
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
    router.push(safeNext(next));
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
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
