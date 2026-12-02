import { describe, expect, it } from "vitest";

import {
  formErrors,
  isPlatformUrl,
  profileFormSchema,
  suggestHandle,
  type ProfileFormInput,
} from "./influencer-profile-form";
import { SOCIAL_PLATFORMS } from "./search-params";

function input(extra: Partial<ProfileFormInput> = {}): ProfileFormInput {
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((p) => [
      p,
      { enabled: false, url: "", followers: "" },
    ]),
  ) as ProfileFormInput["platforms"];
  return {
    city: "İzmir",
    niche: "Moda & Stil",
    gender: "female",
    bio: "Yerli tasarımcılar.",
    skills: ["Reels"],
    platforms,
    ...extra,
  };
}

function errorsOf(value: ProfileFormInput) {
  const result = profileFormSchema.safeParse(value);
  return result.success ? {} : formErrors(result.error);
}

describe("isPlatformUrl", () => {
  it.each([
    ["instagram", "https://instagram.com/x"],
    ["instagram", "https://www.instagram.com/x"],
    ["youtube", "https://youtu.be/x"],
    ["youtube", "https://m.youtube.com/@x"],
    ["x", "https://twitter.com/x"],
  ] as const)("%s %s kabul", (platform, url) => {
    expect(isPlatformUrl(platform, url)).toBe(true);
  });

  it.each([
    ["instagram", "http://instagram.com/x"],
    ["instagram", "javascript:alert(1)"],
    ["instagram", "https://instagram.com.evil.example/x"],
    ["instagram", "https://evil.example/instagram.com"],
    ["instagram", "https://kullanici:sifre@instagram.com/x"],
    ["instagram", "https://tiktok.com/@x"],
    ["instagram", "instagram.com/x"],
  ] as const)("%s %s ret", (platform, url) => {
    expect(isPlatformUrl(platform, url)).toBe(false);
  });
});

describe("profileFormSchema", () => {
  it("geçerli profili ve platformu döndürür", () => {
    const value = input({
      handle: " Deniz.Test ",
      platforms: {
        ...input().platforms,
        instagram: {
          enabled: true,
          url: "https://instagram.com/deniz",
          followers: "1.250.000",
        },
      },
    });
    expect(profileFormSchema.parse(value)).toMatchObject({
      handle: "deniz.test",
      city: "İzmir",
      platforms: [
        {
          platform: "instagram",
          url: "https://instagram.com/deniz",
          followers: 1_250_000,
        },
      ],
    });
  });

  it("hatalı alanları kendi mesajıyla reddeder", () => {
    expect(
      errorsOf(
        input({
          handle: "a",
          city: "",
          niche: "Uydurma",
          bio: "x".repeat(601),
          skills: [
            "Reels",
            "Vlog",
            "Skeç",
            "Çekiliş",
            "Kutu açılışı",
            "Seri içerik",
            "Canlı yayın",
            "Tarif videosu",
            "İndirim kodu",
          ],
          platforms: {
            ...input().platforms,
            tiktok: {
              enabled: true,
              url: "http://tiktok.com/@x",
              followers: "",
            },
          },
        }),
      ),
    ).toEqual({
      handle:
        "Kullanıcı adı 3–30 karakter; yalnız küçük harf, rakam, nokta ve alt çizgi.",
      city: "Bu alanı doldur.",
      niche: "Listeden bir seçenek seç.",
      bio: "Biyografi en fazla 600 karakter.",
      skills: "En fazla 8 içerik türü seç.",
      "platform.tiktok.url":
        "Bağlantı https:// ile başlamalı ve TikTok adresi olmalı.",
      "platform.tiktok.followers": "Takipçi sayısını yaz.",
    });
  });

  it("listede olmayan içerik türlerini atar", () => {
    expect(
      profileFormSchema.parse(input({ skills: ["Reels", "<script>"] })).skills,
    ).toEqual(["Reels"]);
  });
});

describe("kullanıcı adı önerisi (#132)", () => {
  it("bağlı hesabın adını Martrin kuralına uydurur", () => {
    expect(suggestHandle("@elif.mutfakta")).toBe("elif.mutfakta");
    expect(suggestHandle("Şükrü Öztürk")).toBe("sukruozturk");
    expect(suggestHandle("IşıL_99")).toBe("isil_99");
    expect(suggestHandle("a".repeat(40))).toBe("a".repeat(30));
  });

  it("uymayan ya da boş adda öneri yok", () => {
    expect(suggestHandle("@x")).toBe("");
    expect(suggestHandle("😀😀😀")).toBe("");
    expect(suggestHandle(null)).toBe("");
  });
});
