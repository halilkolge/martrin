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

  it("1–8 Aralık için 15 gün birimi tek birim sayar", () => {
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

  it("1–31 Aralık aralığını tek takvim ayı olarak hesaplar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2026-12-31")).toEqual({
      units: 1,
      totalKurus: 300_000,
    });
  });

  it("başlangıca ay ekleyerek takvim ayı sayısını hesaplar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2027-01-01")).toEqual({
      units: 2,
      totalKurus: 600_000,
    });
    expect(quoteSpace(prices, "month", "2026-12-15", "2027-01-14")).toEqual({
      units: 1,
      totalKurus: 300_000,
    });
    expect(quoteSpace(prices, "month", "2026-12-15", "2027-01-15")).toEqual({
      units: 2,
      totalKurus: 600_000,
    });
  });

  it("ay sonunu kırparak takvim ayı hesaplar", () => {
    expect(quoteSpace(prices, "month", "2027-01-31", "2027-02-27")).toEqual({
      units: 1,
      totalKurus: 300_000,
    });
  });

  it("tek günlük aralığı bir takvim ayı sayar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2026-12-01")).toEqual({
      units: 1,
      totalKurus: 300_000,
    });
  });

  it("bir yıla yakın aralığı on iki takvim ayı sayar", () => {
    expect(quoteSpace(prices, "month", "2026-12-01", "2027-11-30")).toEqual({
      units: 12,
      totalKurus: 3_600_000,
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
