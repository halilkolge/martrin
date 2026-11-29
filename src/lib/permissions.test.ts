import { describe, expect, it } from "vitest";

import { userRole } from "@/db/schema/users";

import {
  canAccess,
  PANEL_LINKS,
  ROLES,
  visiblePanelLinks,
} from "./permissions";

// Görev tanımındaki izin tablosu (#11); kod tablosundan bağımsız yazıldı.
const EXPECTED: Record<string, string[]> = {
  "/panel/reklam-veren": ["advertiser", "agency", "admin"],
  "/panel/satici": ["influencer", "space_owner", "admin"],
  "/panel/ekip": ["influencer", "space_owner", "agency", "admin"],
  "/panel/kazanc": ["influencer", "space_owner", "admin"],
  "/yonetim": ["admin"],
};

describe("izin tablosu", () => {
  it("rol listesi veritabanı enum'ıyla aynı", () => {
    expect([...ROLES]).toEqual(userRole.enumValues);
  });

  it("tablodaki her yol × rol beklenen sonucu verir", () => {
    expect(PANEL_LINKS.map((link) => link.href).sort()).toEqual(
      Object.keys(EXPECTED).sort(),
    );
    for (const [path, allowed] of Object.entries(EXPECTED)) {
      for (const role of ROLES) {
        expect(canAccess(role, path), `${role} ${path}`).toBe(
          allowed.includes(role),
        );
      }
    }
  });

  it("alt yollar üst yolun kuralını alır, benzer adlı yollar almaz", () => {
    expect(canAccess("admin", "/yonetim/ayarlar")).toBe(true);
    expect(canAccess("advertiser", "/yonetim/ayarlar")).toBe(false);
    expect(canAccess("advertiser", "/yonetimler")).toBe(true);
  });

  it("tablo dışı yol herkese açık; bilinmeyen ya da boş rol korumalı yola giremez", () => {
    expect(canAccess("advertiser", "/alanlar")).toBe(true);
    expect(canAccess(null, "/alanlar")).toBe(true);
    expect(canAccess("x", "/panel/satici")).toBe(false);
    expect(canAccess(undefined, "/yonetim")).toBe(false);
  });

  it("menü bağlantılarını role göre süzer", () => {
    expect(visiblePanelLinks(null)).toEqual([]);
    expect(visiblePanelLinks("advertiser").map((link) => link.label)).toEqual([
      "Reklam veren paneli",
    ]);
    expect(visiblePanelLinks("admin")).toHaveLength(5);
  });
});
