export type SpacePrice = {
  unit: string;
  priceKurus: number;
};

export type SpaceQuote =
  { units: number; totalKurus: number } | { error: string };

const DAYS_PER_UNIT: Record<string, number> = {
  day: 1,
  week: 7,
  two_weeks: 15,
  month: 30,
};

/** Seçilen birim ve kapsayıcı tarih aralığı için alan fiyatını hesaplar. */
export function quoteSpace(
  prices: SpacePrice[],
  unit: string,
  startDate: string,
  endDate: string,
): SpaceQuote {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { error: "Başlangıç ve bitiş tarihlerini seç." };
  }
  if (end < start) {
    return { error: "Bitiş tarihi başlangıç tarihinden önce olamaz." };
  }

  const price = prices.find((item) => item.unit === unit);
  if (!price) {
    return { error: "Bu alan seçilen fiyat birimiyle satılmıyor." };
  }

  const days = Math.floor((end - start) / 86_400_000) + 1;
  const units = DAYS_PER_UNIT[unit] ? Math.ceil(days / DAYS_PER_UNIT[unit]) : 1;

  return { units, totalKurus: units * price.priceKurus };
}
