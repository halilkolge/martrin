import { z } from "zod";

import { formatTRY } from "./format-try";
import { parseTRY } from "./parse-try";

export const PRICE_UNITS = [
  "day",
  "week",
  "two_weeks",
  "month",
  "spot",
  "event",
] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

// space_prices.price_kurus bir PostgreSQL integer'ı; sınırın altında yuvarlak bir tavan.
export const MAX_PRICE_KURUS = 2_000_000_000;

const unitInput = z.object({ enabled: z.boolean(), price: z.string() });

/** Fiyat formunun ham girdisi (form ve sunucu aynı şemayı kullanır, #24). */
export const spacePriceFormSchema = z
  .object({
    digital: z.boolean(),
    units: z.record(z.enum(PRICE_UNITS), unitInput),
    spotSeconds: z.string(),
    spotsPerHour: z.string(),
  })
  .transform((input, ctx) => {
    const fail = (path: string[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    const prices: { unit: PriceUnit; priceKurus: number }[] = [];
    for (const unit of PRICE_UNITS) {
      const entry = input.units[unit];
      if (!entry.enabled) continue;
      if (unit === "spot" && !input.digital) {
        fail(["price", unit], "Spot yalnız dijital ekranlarda satılır.");
        continue;
      }
      const priceKurus = parseTRY(entry.price);
      if (priceKurus === null)
        fail(["price", unit], "Fiyatı yaz. Örnek: 1.490");
      else if (priceKurus === 0)
        fail(["price", unit], "Fiyat sıfırdan büyük olmalı.");
      else if (priceKurus > MAX_PRICE_KURUS)
        fail(
          ["price", unit],
          `Fiyat en fazla ${formatTRY(MAX_PRICE_KURUS)} olabilir.`,
        );
      else prices.push({ unit, priceKurus });
    }
    if (!PRICE_UNITS.some((unit) => input.units[unit].enabled))
      fail(["units"], "En az bir fiyat birimi seç.");

    let spotSeconds: number | null = null;
    let spotsPerHour: number | null = null;
    if (input.digital) {
      spotSeconds = wholeNumber(input.spotSeconds);
      spotsPerHour = wholeNumber(input.spotsPerHour);
      if (input.spotSeconds.trim() && !inRange(spotSeconds, 1, 600))
        fail(["spotSeconds"], "Spot süresi 1–600 saniye olmalı.");
      if (input.spotsPerHour.trim() && !inRange(spotsPerHour, 1, 3600))
        fail(["spotsPerHour"], "Saatlik gösterim 1–3600 olmalı.");
      if (
        input.units.spot.enabled &&
        (!input.spotSeconds.trim() || !input.spotsPerHour.trim())
      )
        fail(
          ["spotSeconds"],
          "Spot satmak için spot süresini ve saatlik gösterimi yaz.",
        );
    }

    return { prices, spotSeconds, spotsPerHour };
  });

export type SpacePriceFormInput = z.input<typeof spacePriceFormSchema>;
export type SpacePriceFormOutput = z.output<typeof spacePriceFormSchema>;

function wholeNumber(value: string): number | null {
  const text = value.trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

function inRange(value: number | null, min: number, max: number): boolean {
  return value !== null && value >= min && value <= max;
}

export type SpacePriceFields = Omit<SpacePriceFormInput, "digital">;

/**
 * `FormData`'yı form alanlarına çevirir (`enabled.<birim>`, `price.<birim>`, spot alanları).
 * `digital` bilerek yok: alanın dijital olup olmadığı sunucuda veritabanından okunur.
 */
export function spacePriceFields(formData: FormData): SpacePriceFields {
  const units = Object.fromEntries(
    PRICE_UNITS.map((unit) => [
      unit,
      {
        enabled: formData.get(`enabled.${unit}`) === "on",
        price: String(formData.get(`price.${unit}`) ?? ""),
      },
    ]),
  ) as SpacePriceFormInput["units"];
  return {
    units,
    spotSeconds: String(formData.get("spotSeconds") ?? ""),
    spotsPerHour: String(formData.get("spotsPerHour") ?? ""),
  };
}

/** Zod hatalarını `price.week`, `spotSeconds`, `units` gibi anahtarlara göre ilk mesaja indirger. */
export function spacePriceErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
