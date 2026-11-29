import { describe, expect, it } from "vitest";

import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("site içi yolları olduğu gibi döndürür", () => {
    expect(safeNext("/alan/x")).toBe("/alan/x");
    expect(safeNext("/alanlar?city=İzmir")).toBe("/alanlar?city=İzmir");
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "alanlar",
    "/\tevil",
  ])("%j için ana sayfaya döner", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});
