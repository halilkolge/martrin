import { z } from "zod";

import { formatTRY } from "./format-try";
import { parseTRY } from "./parse-try";
import { MAX_PRICE_KURUS } from "./space-price-form";

const REQUIRED = "Bu alanı doldur.";

/** Paket formu (#18). Teslim süresi veritabanı kısıtıyla aynı: 1–90 gün. */
export const packageFormSchema = z
  .object({
    title: z.string(),
    description: z.string(),
    price: z.string(),
    deliveryDays: z.string(),
    active: z.boolean(),
  })
  .transform((input, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    const title = input.title.trim();
    if (!title) fail("title", REQUIRED);
    else if (title.length > 80) fail("title", "Başlık en fazla 80 karakter.");

    const description = input.description.trim();
    if (!description) fail("description", REQUIRED);
    else if (description.length > 500)
      fail("description", "İçerik açıklaması en fazla 500 karakter.");

    const priceKurus = parseTRY(input.price);
    if (priceKurus === null) fail("price", "Fiyatı yaz. Örnek: 1.490");
    else if (priceKurus === 0) fail("price", "Fiyat sıfırdan büyük olmalı.");
    else if (priceKurus > MAX_PRICE_KURUS)
      fail("price", `Fiyat en fazla ${formatTRY(MAX_PRICE_KURUS)} olabilir.`);

    const days = input.deliveryDays.trim();
    const deliveryDays = /^\d{1,2}$/.test(days) ? Number(days) : NaN;
    if (!(deliveryDays >= 1 && deliveryDays <= 90))
      fail("deliveryDays", "Teslim süresi 1–90 gün olmalı.");

    return {
      title,
      description,
      priceKurus: priceKurus ?? 0,
      deliveryDays,
      active: input.active,
    };
  });

export type PackageFormInput = z.input<typeof packageFormSchema>;

export function packageFields(formData: FormData): PackageFormInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  return {
    title: text("title"),
    description: text("description"),
    price: text("price"),
    deliveryDays: text("deliveryDays"),
    active: formData.get("active") === "on",
  };
}
