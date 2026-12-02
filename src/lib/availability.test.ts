import { describe, expect, it } from "vitest";

import {
  addDays,
  dayStatus,
  formatMonth,
  isDay,
  monthGrid,
  overlaps,
  rangeSchema,
  shiftMonth,
  todayInIstanbul,
  type BusyRange,
} from "./availability";

const TODAY = "2026-12-01";

function errors(start: string, end: string) {
  const result = rangeSchema(TODAY).safeParse({ start, end });
  return result.success
    ? {}
    : Object.fromEntries(
        result.error.issues.map((issue) => [issue.path[0], issue.message]),
      );
}

describe("tarih aralığı doğrulama", () => {
  it("geçerli aralığı kabul eder", () => {
    expect(
      rangeSchema(TODAY).parse({ start: TODAY, end: "2026-12-07" }),
    ).toEqual({ start: TODAY, end: "2026-12-07" });
  });

  it("her hatayı kendi mesajıyla verir", () => {
    expect(errors("", "2026-12-07")).toEqual({ start: "Tarihi seç." });
    expect(errors("2026-02-30", "2026-12-07")).toEqual({
      start: "Tarihi seç.",
    });
    expect(errors("2026-11-30", "2026-12-07")).toEqual({
      start: "Geçmiş bir tarih seçemezsin.",
    });
    expect(errors("2026-12-07", "2026-12-06")).toEqual({
      end: "Bitiş tarihi başlangıçtan önce olamaz.",
    });
    expect(errors(TODAY, addDays(TODAY, 365))).toEqual({});
    expect(errors(TODAY, addDays(TODAY, 366))).toEqual({
      end: "En çok 366 gün seçebilirsin.",
    });
  });
});

describe("takvim yardımcıları", () => {
  it("gerçek günü tanır", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2027-02-29")).toBe(false);
    expect(isDay("2026-1-01")).toBe(false);
  });

  it("İstanbul gününü verir (UTC+3)", () => {
    expect(todayInIstanbul(new Date("2026-11-30T21:30:00Z"))).toBe(
      "2026-12-01",
    );
    expect(todayInIstanbul(new Date("2026-11-30T20:59:00Z"))).toBe(
      "2026-11-30",
    );
  });

  it("ay ızgarası: 1 Aralık 2026 Salı", () => {
    const grid = monthGrid("2026-12");
    expect(grid.offset).toBe(1);
    expect(grid.days).toHaveLength(31);
    expect(grid.days.at(-1)).toBe("2026-12-31");
    expect(monthGrid("2027-02").days).toHaveLength(28);
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(formatMonth("2026-12")).toBe("Aralık 2026");
  });

  it("örtüşme uç günleri dahil sayar", () => {
    const a = { start: "2026-12-01", end: "2026-12-05" };
    expect(overlaps(a, { start: "2026-12-05", end: "2026-12-09" })).toBe(true);
    expect(overlaps(a, { start: "2026-12-06", end: "2026-12-09" })).toBe(false);
    expect(overlaps(a, { start: "2026-11-01", end: "2026-12-01" })).toBe(true);
  });

  it("dolu opsiyondan önce gelir", () => {
    const busy: BusyRange[] = [
      { start: "2026-12-03", end: "2026-12-05", kind: "option" },
      { start: "2026-12-05", end: "2026-12-06", kind: "blocked" },
    ];
    expect(dayStatus("2026-12-02", busy)).toBeNull();
    expect(dayStatus("2026-12-03", busy)).toBe("option");
    expect(dayStatus("2026-12-05", busy)).toBe("busy");
  });
});
