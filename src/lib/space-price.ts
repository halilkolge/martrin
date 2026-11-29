export type PriceUnit =
  "day" | "week" | "two_weeks" | "month" | "spot" | "event";

export type SpacePrice = { unit: PriceUnit; priceKurus: number };

export type SpaceQuote =
  { units: number; totalKurus: number } | { error: string };

const DAY_MS = 86_400_000;
const DAYS_PER_UNIT: Partial<Record<PriceUnit, number>> = {
  day: 1,
  week: 7,
  two_weeks: 14,
  month: 30,
};

// "YYYY-MM-DD" (input type=date) biçimini UTC gün sayısına çevirir.
function toUtcDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return null;
  return time / DAY_MS;
}

/** Alanın seçilen birim ve tarih aralığı (iki tarih dahil) için toplam fiyatını hesaplar. */
export function quoteSpace(
  prices: SpacePrice[],
  unit: PriceUnit,
  startDate: string,
  endDate: string,
): SpaceQuote {
  const price = prices.find((item) => item.unit === unit);
  if (!price)
    return {
      error: "Bu alan seçtiğin birimle satılmıyor. Başka bir birim seç.",
    };

  const start = toUtcDay(startDate);
  const end = toUtcDay(endDate);
  if (start === null || end === null)
    return { error: "Başlangıç ve bitiş tarihini seç." };
  if (end < start)
    return { error: "Bitiş tarihi başlangıç tarihinden önce olamaz." };

  const days = end - start + 1;
  const perUnit = DAYS_PER_UNIT[unit];
  const units = perUnit ? Math.ceil(days / perUnit) : 1;
  return { units, totalKurus: units * price.priceKurus };
}
