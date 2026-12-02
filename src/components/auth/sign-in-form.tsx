"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, signInSchema } from "@/lib/auth-schemas";
import { safeNext } from "@/lib/safe-next";

import { FormMessage, GENERIC_ERROR, RATE_LIMIT_ERROR } from "./auth-shell";

const SUSPENDED =
  "Hesabın askıya alındı. Bir yanlışlık olduğunu düşünüyorsan İletişim sayfasından bize yaz.";

const INVALID_CREDENTIALS =
  "E-posta ya da şifre yanlış. Tekrar dene ya da şifreni sıfırla.";

export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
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
    const { error } = await authClient.signIn.email(parsed.data);
    setPending(false);
    if (error) {
      setFormError(
        error.status === 429
          ? RATE_LIMIT_ERROR
          : error.code === "ACCOUNT_SUSPENDED"
            ? SUSPENDED
            : error.status === 401 || error.code === "INVALID_EMAIL_OR_PASSWORD"
              ? INVALID_CREDENTIALS
              : GENERIC_ERROR,
      );
      return;
    }
    // next yoksa /panel rolün açılış sayfasına yönlendirir (#122).
    router.push(next ? safeNext(next) : "/panel");
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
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
        autoComplete="current-password"
        error={errors.password}
      />
      <Button type="submit" loading={pending} className="w-full">
        Giriş yap
      </Button>
    </form>
  );
}
