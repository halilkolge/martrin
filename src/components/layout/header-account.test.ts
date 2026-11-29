import { describe, expect, it } from "vitest";

import { initials } from "./header-account";

describe("initials", () => {
  it("ilk iki kelimenin baş harflerini Türkçe büyük harfle döndürür", () => {
    expect(initials("Deneme Marka")).toBe("DM");
    expect(initials("  ışık  izmir reklam ")).toBe("Iİ");
    expect(initials("Martrin")).toBe("M");
  });

  it("boş addan boş metin döndürür", () => {
    expect(initials("   ")).toBe("");
  });
});
