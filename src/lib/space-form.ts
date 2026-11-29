import { z } from "zod";

import { SPACE_TYPES, type SpaceType } from "./search-params";

const REQUIRED = "Bu alanı doldur.";

export const FACINGS = [
  "Kuzey",
  "Kuzeydoğu",
  "Doğu",
  "Güneydoğu",
  "Güney",
  "Güneybatı",
  "Batı",
  "Kuzeybatı",
] as const;

export const PRINT_OPTIONS = ["included", "extra", "advertiser"] as const;
export type PrintOption = (typeof PRINT_OPTIONS)[number];

// Türkiye'yi kapsayan dikdörtgen (yaklaşık).
export const TURKEY_BOUNDS = {
  minLat: 35.8,
  maxLat: 42.2,
  minLng: 25.6,
  maxLng: 44.9,
};

/** "12", "12,5" ya da "12.5" metre → santimetre; geçersizse null. 0,1–100 m. */
export function metersToCm(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const cm = Math.round(Number(text) * 100);
  return cm >= 10 && cm <= 10_000 ? cm : null;
}

function coordinate(value: string): number | null {
  const text = value.trim().replace(",", ".");
  return /^-?\d{1,3}(\.\d+)?$/.test(text) ? Number(text) : null;
}

/** Alan formu (#23). Durum ve sahip formdan alınmaz; sunucu belirler. */
export const spaceFormSchema = z
  .object({
    title: z.string(),
    type: z.string(),
    city: z.string(),
    district: z.string(),
    neighborhood: z.string(),
    lat: z.string(),
    lng: z.string(),
    width: z.string(),
    height: z.string(),
    lit: z.boolean(),
    digital: z.boolean(),
    facing: z.string(),
    printOption: z.string(),
    estDailyViews: z.string(),
  })
  .transform((input, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const text = (key: "title" | "city" | "district", max: number) => {
      const value = input[key].trim();
      if (!value) fail(key, REQUIRED);
      else if (value.length > max) fail(key, `En fazla ${max} karakter yaz.`);
      return value;
    };

    const title = text("title", 120);
    const city = text("city", 40);
    const district = text("district", 60);
    const neighborhood = input.neighborhood.trim().slice(0, 80) || null;

    const type = SPACE_TYPES.find((value) => value === input.type);
    if (!type) fail("type", "Listeden bir seçenek seç.");
    const printOption = PRINT_OPTIONS.find(
      (value) => value === input.printOption,
    );
    if (!printOption) fail("printOption", "Listeden bir seçenek seç.");
    const facing = input.facing
      ? (FACINGS.find((value) => value === input.facing) ?? null)
      : null;
    if (input.facing && !facing) fail("facing", "Listeden bir seçenek seç.");

    const lat = coordinate(input.lat);
    const lng = coordinate(input.lng);
    if (lat === null || lng === null)
      fail("location", "Haritadan bir nokta seç ya da enlem ve boylamı yaz.");
    else if (
      lat < TURKEY_BOUNDS.minLat ||
      lat > TURKEY_BOUNDS.maxLat ||
      lng < TURKEY_BOUNDS.minLng ||
      lng > TURKEY_BOUNDS.maxLng
    )
      fail("location", "Konum Türkiye sınırları içinde olmalı.");

    const widthCm = metersToCm(input.width);
    if (widthCm === null) fail("width", "Ölçüyü metre olarak yaz. Örnek: 12,5");
    const heightCm = metersToCm(input.height);
    if (heightCm === null)
      fail("height", "Ölçüyü metre olarak yaz. Örnek: 12,5");

    const views = input.estDailyViews.trim().replace(/\./g, "");
    const estDailyViews = /^\d{1,8}$/.test(views) ? Number(views) : NaN;
    if (!(estDailyViews >= 1 && estDailyViews <= 10_000_000))
      fail(
        "estDailyViews",
        "Günlük görüntülenme 1 ile 10.000.000 arasında olmalı.",
      );

    return {
      title,
      type: (type ?? "other") as SpaceType,
      city,
      district,
      neighborhood,
      lat: lat ?? 0,
      lng: lng ?? 0,
      widthCm: widthCm ?? 0,
      heightCm: heightCm ?? 0,
      lit: input.lit,
      digital: input.digital,
      facing,
      printOption: (printOption ?? "extra") as PrintOption,
      estDailyViews,
    };
  });

export type SpaceFormInput = z.input<typeof spaceFormSchema>;
export type SpaceFormOutput = z.output<typeof spaceFormSchema>;

export function spaceFields(formData: FormData): SpaceFormInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  return {
    title: text("title"),
    type: text("type"),
    city: text("city"),
    district: text("district"),
    neighborhood: text("neighborhood"),
    lat: text("lat"),
    lng: text("lng"),
    width: text("width"),
    height: text("height"),
    lit: formData.get("lit") === "on",
    digital: formData.get("digital") === "on",
    facing: text("facing"),
    printOption: text("printOption"),
    estDailyViews: text("estDailyViews"),
  };
}
