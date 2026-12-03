import { z } from "zod";

// Satıcı ödeme bilgileri (#141). IBAN yalnız Türkiye (TR, 26 karakter).

export const PAYOUT_TYPES = [
  ["individual", "Bireysel hesap"],
  ["exemption", "İçerik üreticisi istisna hesabı"],
] as const;
export type PayoutType = (typeof PAYOUT_TYPES)[number][0];

/** Boşlukları atar, büyük harfe çevirir. */
export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

/** ISO 13616 sağlama toplamı: harfler sayıya çevrilir, 97'ye bölümden kalan 1 olmalı. */
export function ibanChecksumOk(iban: string): boolean {
  const moved = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const char of moved) {
    const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of digits)
      remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export function ibanError(value: string): string | null {
  const iban = normalizeIban(value);
  if (!iban) return "IBAN'ı yaz.";
  if (!iban.startsWith("TR")) return "IBAN TR ile başlamalı.";
  if (iban.length !== 26)
    return `IBAN 26 karakter olmalı, şu an ${iban.length}.`;
  if (!/^TR\d{24}$/.test(iban)) return "TR'den sonra yalnız rakam olmalı.";
  if (!ibanChecksumOk(iban))
    return "IBAN geçersiz görünüyor. Rakamları kontrol et.";
  return null;
}

/** Ekranda gösterilecek tek biçim: yalnız son 4 hane. */
export function maskIban(last4: string): string {
  return `TR•• •••• •••• •••• •••• •• ${last4}`;
}

export const payoutFormSchema = z
  .object({ payoutType: z.string(), iban: z.string(), password: z.string() })
  .transform((input, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const known = PAYOUT_TYPES.map(([value]) => value) as string[];
    if (!known.includes(input.payoutType))
      fail("payoutType", "Ödeme türünü seç.");
    const error = ibanError(input.iban);
    if (error) fail("iban", error);
    if (!input.password)
      fail("password", "Değişikliği onaylamak için şifreni yaz.");
    return {
      payoutType: input.payoutType as PayoutType,
      iban: normalizeIban(input.iban),
      password: input.password,
    };
  });

export type PayoutFormInput = z.input<typeof payoutFormSchema>;
