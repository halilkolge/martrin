import { describe, expect, it } from "vitest";

import { formatTRY } from "./format-try";
import { parseTRY } from "./parse-try";

describe("parseTRY", () => {
  it.each([
    ["1.490", 149_000],
    ["1490", 149_000],
    ["1490,5", 149_050],
    ["1.490,05", 149_005],
    ["₺78.000", 7_800_000],
    [" 225.000 ", 22_500_000],
    ["0", 0],
  ])("%j → %i kuruş", (input, expected) => {
    expect(parseTRY(input)).toBe(expected);
  });

  it.each([
    "",
    "  ",
    "-5",
    "abc",
    "12a",
    "1,234",
    "1.49",
    "1.490,505",
    "1,2,3",
    "12.34.5",
  ])("%j için null döner", (input) => {
    expect(parseTRY(input)).toBeNull();
  });

  it("formatTRY çıktısını geri okur", () => {
    for (const kurus of [149_000, 12_345, 7_800_000]) {
      expect(parseTRY(formatTRY(kurus))).toBe(kurus);
    }
  });
});
