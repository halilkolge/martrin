"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, forgotPasswordSchema } from "@/lib/auth-schemas";

import { FormMessage, RATE_LIMIT_ERROR } from "./auth-shell";

const SENT =
  "Bu e-postayla bir hesap varsa sıfırlama bağlantısı gönderdik. Gelen kutunu kontrol et.";

export function ForgotPasswordForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{
    tone: "error" | "success";
    text: string;
  }>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = forgotPasswordSchema.safeParse({ email: form.get("email") });
    setMessage(undefined);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const { error } = await authClient.requestPasswordReset({
      email: parsed.data.email,
      redirectTo: "/sifre-sifirla",
    });
    setPending(false);
    // Hesabın var olup olmadığı belli edilmez: hız sınırı dışında her durumda aynı mesaj.
    setMessage(
      error?.status === 429
        ? { tone: "error", text: RATE_LIMIT_ERROR }
        : { tone: "success", text: SENT },
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {message ? (
        <FormMessage tone={message.tone}>{message.text}</FormMessage>
      ) : null}
      <Input
        label="E-posta"
        name="email"
        type="email"
        autoComplete="email"
        error={errors.email}
      />
      <Button type="submit" loading={pending} className="w-full">
        Sıfırlama bağlantısı gönder
      </Button>
    </form>
  );
}
