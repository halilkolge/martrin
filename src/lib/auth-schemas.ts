import { z } from "zod";

// Şifre sınırları tek yerde: form doğrulaması ve Better Auth (auth.ts) aynı değerleri kullanır.
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

const REQUIRED = "Bu alanı doldur.";

const email = z
  .string()
  .trim()
  .min(1, REQUIRED)
  .pipe(z.email("Geçerli bir e-posta adresi yaz."));

const password = z
  .string()
  .min(1, REQUIRED)
  .min(
    MIN_PASSWORD_LENGTH,
    `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalı.`,
  )
  .max(
    MAX_PASSWORD_LENGTH,
    `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir.`,
  );

export const signInSchema = z.object({
  email,
  password: z.string().min(1, REQUIRED),
});

/** Kayıtta seçilebilen hesap türleri (#125). Ajans ve yönetici burada yok; onları yönetici verir. */
export const ACCOUNT_TYPES = [
  "advertiser",
  "influencer",
  "space_owner",
] as const;

export const ACCOUNT_TYPE_LABELS: Record<
  (typeof ACCOUNT_TYPES)[number],
  string
> = {
  advertiser: "Reklam vermek istiyorum",
  influencer: "Influencer'ım",
  space_owner: "Reklam alanım var (billboard, ekran)",
};

export const accountTypeSchema = z.enum(ACCOUNT_TYPES, {
  error: "Hesap türünü seç.",
});

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, REQUIRED)
    .max(120, "En fazla 120 karakter yaz."),
  email,
  password,
  accountType: accountTypeSchema,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ password });

/** Zod hatalarını alan adına göre ilk mesaja indirger (form alanlarının `error` prop'u için). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !result[key]) result[key] = issue.message;
  }
  return result;
}
