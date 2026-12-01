import { describe, expect, it } from "vitest";

import {
  PRICE_UNITS,
  spacePriceErrors,
  spacePriceFormSchema,
  type PriceUnit,
  type SpacePriceFormInput,
} from "./space-price-form";

function input(
  enabled: Partial<Record<PriceUnit, string>>,
  extra: Partial<SpacePriceFormInput> = {},
): SpacePriceFormInput {
  const units = Object.fromEntries(
    PRICE_UNITS.map((unit) => [
      unit,
      { enabled: unit in enabled, price: enabled[unit] ?? "" },
    ]),
  ) as SpacePriceFormInput["units"];
  return { digital: false, units, spotSeconds: "", spotsPerHour: "", ...extra };
}

function errorsOf(value: SpacePriceFormInput) {
  const result = spacePriceFormSchema.safeParse(value);
  return result.success ? {} : spacePriceErrors(result.error);
}

describe("spacePriceFormSchema", () => {
  it("etkin birimleri kuruşa çevirir, etkin olmayanları atlar", () => {
    const result = spacePriceFormSchema.parse(
      input({ week: "78.000", month: "225.000" }),
    );
    expect(result).toEqual({
      prices: [
        { unit: "week", priceKurus: 7_800_000 },
        { unit: "month", priceKurus: 22_500_000 },
      ],
      spotSeconds: null,
      spotsPerHour: null,
    });
  });

  it("dijital alanda spot birimini ve spot alanlarını kabul eder", () => {
    const result = spacePriceFormSchema.parse(
      input(
        { spot: "450" },
        { digital: true, spotSeconds: "15", spotsPerHour: "6" },
      ),
    );
    expect(result).toEqual({
      prices: [{ unit: "spot", priceKurus: 45_000 }],
      spotSeconds: 15,
      spotsPerHour: 6,
    });
  });

  it("hiç birim seçilmezse hata verir", () => {
    expect(errorsOf(input({}))).toEqual({
      units: "En az bir fiyat birimi seç.",
    });
  });

  it("boş, hatalı, sıfır ve çok yüksek fiyatı reddeder", () => {
    expect(
      errorsOf(
        input({ day: "", week: "abc", month: "0", event: "30.000.000" }),
      ),
    ).toEqual({
      "price.day": "Fiyatı yaz. Örnek: 1.490",
      "price.week": "Fiyatı yaz. Örnek: 1.490",
      "price.month": "Fiyat sıfırdan büyük olmalı.",
      "price.event": "Fiyat en fazla ₺20.000.000 olabilir.",
    });
  });

  it("dijital olmayan alanda spot birimini reddeder ve spot alanlarını yok sayar", () => {
    expect(errorsOf(input({ spot: "450" }))).toEqual({
      "price.spot": "Spot yalnız dijital ekranlarda satılır.",
    });
    expect(
      spacePriceFormSchema.parse(
        input({ week: "1.000" }, { spotSeconds: "15", spotsPerHour: "6" }),
      ),
    ).toMatchObject({ spotSeconds: null, spotsPerHour: null });
  });

  it("spot alanlarının sınırlarını ve spot satışının ön koşulunu denetler", () => {
    expect(
      errorsOf(
        input(
          { week: "1.000" },
          { digital: true, spotSeconds: "601", spotsPerHour: "0" },
        ),
      ),
    ).toEqual({
      spotSeconds: "Spot süresi 1–600 saniye olmalı.",
      spotsPerHour: "Saatlik gösterim 1–3600 olmalı.",
    });
    expect(
      errorsOf(input({ spot: "450" }, { digital: true, spotSeconds: "15" })),
    ).toEqual({
      spotSeconds: "Spot satmak için spot süresini ve saatlik gösterimi yaz.",
    });
  });
});
