import { describe, expect, it } from "vitest";

import { quoteSpace, type SpacePrice } from "./space-price";

const prices: SpacePrice[] = [
  { unit: "day", priceKurus: 20_000 },
  { unit: "week", priceKurus: 100_000 },
  { unit: "month", priceKurus: 300_000 },
  { unit: "spot", priceKurus: 5_000 },
];

describe("quoteSpace", () => {
  it("1–7 Aralık haftalık fiyatı 1 hafta sayar", () => {
    expect(quoteSpace(prices, "week", "2026-12-01", "2026-12-07")).toEqual({
      units: 1,
      totalKurus: 100_000,
    });
  });

  it("1–8 Aralık haftalık fiyatı 2 haftaya yuvarlar", () => {
    expect(quoteSpace(prices, "week", "2026-12-01", "2026-12-08")).toEqual({
      units: 2,
      totalKurus: 200_000,
    });
  });

  it("1–31 Aralık aylık fiyatı 31 gün için 2 ay sayar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2026-12-31")).toEqual({
      units: 2,
      totalKurus: 600_000,
    });
  });

  it("günlük fiyatı iki tarih dahil gün sayısıyla çarpar", () => {
    expect(quoteSpace(prices, "day", "2026-12-01", "2026-12-01")).toEqual({
      units: 1,
      totalKurus: 20_000,
    });
    expect(quoteSpace(prices, "day", "2026-12-30", "2027-01-02")).toEqual({
      units: 4,
      totalKurus: 80_000,
    });
  });

  it("spot birimini tarih aralığından bağımsız 1 adet sayar", () => {
    expect(quoteSpace(prices, "spot", "2026-12-01", "2026-12-20")).toEqual({
      units: 1,
      totalKurus: 5_000,
    });
  });

  it("ters tarih aralığında hata döndürür", () => {
    expect(quoteSpace(prices, "week", "2026-12-08", "2026-12-01")).toEqual({
      error: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    });
  });

  it("alanın satmadığı birimde hata döndürür", () => {
    expect(
      quoteSpace(prices, "two_weeks", "2026-12-01", "2026-12-14"),
    ).toHaveProperty("error");
  });

  it("geçersiz ya da boş tarihte hata döndürür", () => {
    expect(quoteSpace(prices, "day", "", "2026-12-01")).toHaveProperty("error");
    expect(
      quoteSpace(prices, "day", "2026-02-30", "2026-03-01"),
    ).toHaveProperty("error");
  });
});
