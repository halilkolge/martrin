import { z } from "zod";

/** Reklam verenin opsiyonu bu kadar saat sonra kendiliğinden düşer (#25). */
export const OPTION_HOURS = 48;
export const MAX_RANGE_DAYS = 366;
export const SIGN_IN_FOR_OPTION =
  "Opsiyon koymak için reklam veren hesabıyla giriş yap.";

/** Takvim günü aralığı, `YYYY-MM-DD`, bitiş dahil. */
export type DayRange = { start: string; end: string };
/** booked: sipariş, blocked: alan sahibi, option: reklam veren opsiyonu. */
export type BusyKind = "booked" | "blocked" | "option";
export type BusyRange = DayRange & { kind: BusyKind };

const DAY_MS = 86_400_000;

function toUtc(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toUtc(value);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

export function addDays(day: string, days: number): string {
  return new Date(toUtc(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** İstanbul'daki bugünün tarihi (`YYYY-MM-DD`). */
export function todayInIstanbul(now = new Date()): string {
  // en-CA biçimi YYYY-MM-DD verir.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
  }).format(now);
}

/** İki aralık en az bir gün ortaksa true (uç günler dahil). */
export function overlaps(a: DayRange, b: DayRange): boolean {
  return a.start <= b.end && b.start <= a.end;
}

/** Günün durumu: dolu (sipariş ya da bloke) opsiyondan önce gelir; boşsa null. */
export function dayStatus(
  day: string,
  busy: readonly BusyRange[],
): "busy" | "option" | null {
  let status: "busy" | "option" | null = null;
  for (const range of busy) {
    if (day < range.start || day > range.end) continue;
    if (range.kind !== "option") return "busy";
    status = "option";
  }
  return status;
}

/** Form girdisi → doğrulanmış aralık. `today` dışarıdan verilir (İstanbul günü). */
export function rangeSchema(today: string) {
  return z
    .object({ start: z.string(), end: z.string() })
    .transform((input, ctx) => {
      const fail = (path: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });
      const start = input.start.trim();
      const end = input.end.trim();
      if (!isDay(start)) fail("start", "Tarihi seç.");
      if (!isDay(end)) fail("end", "Tarihi seç.");
      if (isDay(start) && isDay(end)) {
        if (start < today) fail("start", "Geçmiş bir tarih seçemezsin.");
        else if (end < start)
          fail("end", "Bitiş tarihi başlangıçtan önce olamaz.");
        else if ((toUtc(end) - toUtc(start)) / DAY_MS + 1 > MAX_RANGE_DAYS)
          fail("end", `En çok ${MAX_RANGE_DAYS} gün seçebilirsin.`);
      }
      return { start, end } satisfies DayRange;
    });
}

/** `YYYY-MM` ayının günleri ve Pazartesi'den başlayan haftadaki boşluk sayısı. */
export function monthGrid(month: string): { offset: number; days: string[] } {
  const first = `${month}-01`;
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7));
  const length = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const offset = (new Date(toUtc(first)).getUTCDay() + 6) % 7;
  return {
    offset,
    days: Array.from({ length }, (_, index) => addDays(first, index)),
  };
}

export function shiftMonth(month: string, by: number): string {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7));
  return new Date(Date.UTC(year, monthIndex - 1 + by, 1))
    .toISOString()
    .slice(0, 7);
}

export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtc(`${month}-01`));
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtc(day));
}

/** Opsiyon bitişi gibi anları İstanbul saatiyle gösterir: "3 Aralık 2026 14:00". */
export function formatMoment(moment: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(moment);
}
