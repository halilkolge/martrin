import { describe, expect, it } from "vitest";

import { quoteSpace } from "./space-price";

describe("quoteSpace", () => {
  const prices = [
    { unit: "week", priceKurus: 100_000 },
    { unit: "two_weeks", priceKurus: 180_000 },
    { unit: "month", priceKurus: 300_000 },
  ];

  it("1–7 Aralık için bir hafta fiyatı hesaplar", () => {
    expect(quoteSpace(prices, "week", "2026-12-01", "2026-12-07")).toEqual({
      units: 1,
      totalKurus: 100_000,
    });
  });

  it("1–8 Aralık için iki hafta birimi hesaplar", () => {
    expect(quoteSpace(prices, "two_weeks", "2026-12-01", "2026-12-08")).toEqual(
      { units: 1, totalKurus: 180_000 },
    );
    expect(quoteSpace(prices, "week", "2026-12-01", "2026-12-08")).toEqual({
      units: 2,
      totalKurus: 200_000,
    });
  });

  it("15 gün birimini 15 güne göre hesaplar", () => {
    expect(quoteSpace(prices, "two_weeks", "2026-12-01", "2026-12-15")).toEqual(
      { units: 1, totalKurus: 180_000 },
    );
    expect(quoteSpace(prices, "two_weeks", "2026-12-01", "2026-12-16")).toEqual(
      { units: 2, totalKurus: 360_000 },
    );
  });

  it("31 günlük ayı iki ay birimi olarak hesaplar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2026-12-31")).toEqual({
      units: 2,
      totalKurus: 600_000,
    });
  });

  it("ters tarih ve satılmayan birim için Türkçe hata döndürür", () => {
    expect(quoteSpace(prices, "week", "2026-12-08", "2026-12-01")).toEqual({
      error: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    });
    expect(quoteSpace(prices, "day", "2026-12-01", "2026-12-01")).toEqual({
      error: "Bu alan seçilen fiyat birimiyle satılmıyor.",
    });
  });

  it("spot ve etkinliği tek birim sayar", () => {
    expect(
      quoteSpace(
        [{ unit: "spot", priceKurus: 25_000 }],
        "spot",
        "2026-12-01",
        "2026-12-31",
      ),
    ).toEqual({ units: 1, totalKurus: 25_000 });
  });
});
