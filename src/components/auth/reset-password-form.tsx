"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, resetPasswordSchema } from "@/lib/auth-schemas";

import { FormMessage } from "./auth-shell";

export const EXPIRED_LINK =
  "Bu bağlantının süresi dolmuş. Yeni bir sıfırlama bağlantısı iste.";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = resetPasswordSchema.safeParse({
      password: form.get("password"),
    });
    setFormError(undefined);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const { error } = await authClient.resetPassword({
      newPassword: parsed.data.password,
      token,
    });
    setPending(false);
    if (error) {
      setFormError(EXPIRED_LINK);
      return;
    }
    router.push("/giris?sifre=degisti");
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Input
        label="Yeni şifre"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="En az 10 karakter."
        error={errors.password}
      />
      <Button type="submit" loading={pending} className="w-full">
        Şifreyi değiştir
      </Button>
    </form>
  );
}
