import { describe, expect, it } from "vitest";

import { userRole } from "@/db/schema/users";

import {
  accountLinkFor,
  canAccess,
  homeFor,
  PANEL_LINKS,
  ROLES,
  sellerNav,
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

describe("rol paneli (#122)", () => {
  it("girişten sonra rolün açılış sayfasına gider", () => {
    expect(homeFor("influencer")).toBe("/panel/satici");
    expect(homeFor("space_owner")).toBe("/panel/satici");
    expect(homeFor("admin")).toBe("/yonetim");
    expect(homeFor("advertiser")).toBe("/");
    expect(homeFor("agency")).toBe("/");
    expect(homeFor(null)).toBe("/");
    expect(homeFor("x")).toBe("/");
  });

  it("açılış sayfası her rol için açık", () => {
    for (const role of ROLES)
      expect(canAccess(role, homeFor(role)), role).toBe(true);
  });

  it("satıcı menüsü role özel; diğer rollerde boş", () => {
    expect(sellerNav("space_owner").map((link) => link.label)).toEqual([
      "Genel bakış",
      "Yeni alan",
      "Ödeme bilgileri",
      "Ekibim",
      "Kazanç defteri",
    ]);
    expect(sellerNav("influencer").map((link) => link.label)).toEqual([
      "Genel bakış",
      "Profilim",
      "Yeni paket",
      "Ödeme bilgileri",
      "Ekibim",
      "Kazanç defteri",
    ]);
    for (const role of ["advertiser", "agency", "admin", null, "x"])
      expect(sellerNav(role), String(role)).toEqual([]);
  });

  it("menüdeki her bağlantı o rol için açık", () => {
    for (const role of ROLES)
      for (const link of sellerNav(role))
        expect(canAccess(role, link.href), `${role} ${link.href}`).toBe(true);
  });

  it("baş harf rozeti influencer'da profile, diğer panellilerde panele gider (#125)", () => {
    expect(accountLinkFor("influencer")).toEqual({
      href: "/panel/satici/profil",
      label: "Profilim",
    });
    expect(accountLinkFor("space_owner")).toEqual({
      href: "/panel/satici",
      label: "Panelim",
    });
    expect(accountLinkFor("admin")).toEqual({
      href: "/yonetim",
      label: "Panelim",
    });
    for (const role of ["advertiser", "agency", null, "x"])
      expect(accountLinkFor(role), String(role)).toBeNull();
    for (const role of ROLES) {
      const link = accountLinkFor(role);
      if (link) expect(canAccess(role, link.href), role).toBe(true);
    }
  });
});
