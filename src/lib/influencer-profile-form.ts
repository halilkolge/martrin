import { z } from "zod";

import {
  CITIES,
  GENDERS,
  NICHES,
  PLATFORMS,
  SKILLS,
} from "./influencer-options";
import { SOCIAL_PLATFORMS, type Platform } from "./search-params";

const REQUIRED = "Bu alanı doldur.";

/** Platform başına kabul edilen alan adları (alt alan adları da kabul: www., m. …). */
export const PLATFORM_HOSTS: Record<Platform, string[]> = {
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com", "twitter.com"],
  linkedin: ["linkedin.com"],
  twitch: ["twitch.tv"],
  kick: ["kick.com"],
};

const PLATFORM_LABEL = Object.fromEntries(PLATFORMS) as Record<
  Platform,
  string
>;

/** Bağlantı yalnız https ve platformun kendi alan adı ise geçerlidir (#90 P3). */
export function isPlatformUrl(platform: Platform, value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return PLATFORM_HOSTS[platform].some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

/** "1.250.000" ya da "1250000" → 1250000; geçersizse null. */
function parseCount(value: string): number | null {
  const text = value.trim().replace(/\./g, "");
  if (!/^\d{1,10}$/.test(text)) return null;
  const count = Number(text);
  return count <= 2_000_000_000 ? count : null;
}

const platformInput = z.object({
  enabled: z.boolean(),
  url: z.string(),
  followers: z.string(),
});

export const HANDLE_PATTERN = /^[a-z0-9._]{3,30}$/;

/** Profil formu (oluşturma ve düzenleme ortak). `handle` yalnız oluşturmada gelir. */
export const profileFormSchema = z
  .object({
    handle: z.string().optional(),
    city: z.string(),
    niche: z.string(),
    gender: z.string(),
    bio: z.string(),
    skills: z.array(z.string()),
    platforms: z.record(z.enum(SOCIAL_PLATFORMS), platformInput),
  })
  .transform((input, ctx) => {
    const fail = (path: string[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    const handle = input.handle?.trim().toLowerCase();
    if (input.handle !== undefined && !handle) fail(["handle"], REQUIRED);
    else if (handle !== undefined && !HANDLE_PATTERN.test(handle))
      fail(
        ["handle"],
        "Kullanıcı adı 3–30 karakter; yalnız küçük harf, rakam, nokta ve alt çizgi.",
      );

    const pick = <T extends string>(
      key: "city" | "niche" | "gender",
      options: readonly T[],
    ): T | undefined => {
      const value = input[key].trim();
      if (!value) fail([key], REQUIRED);
      else if (!options.includes(value as T))
        fail([key], "Listeden bir seçenek seç.");
      else return value as T;
      return undefined;
    };
    const city = pick("city", CITIES);
    const niche = pick("niche", NICHES);
    const gender = pick(
      "gender",
      GENDERS.map(([value]) => value),
    );

    const bio = input.bio.trim();
    if (!bio) fail(["bio"], REQUIRED);
    else if (bio.length > 600)
      fail(["bio"], "Biyografi en fazla 600 karakter.");

    const skills = [...new Set(input.skills)].filter((skill) =>
      (SKILLS as readonly string[]).includes(skill),
    );
    if (skills.length > 8) fail(["skills"], "En fazla 8 içerik türü seç.");

    const platforms: { platform: Platform; url: string; followers: number }[] =
      [];
    for (const platform of SOCIAL_PLATFORMS) {
      const row = input.platforms[platform];
      if (!row.enabled) continue;
      const url = row.url.trim();
      if (!isPlatformUrl(platform, url))
        fail(
          ["platform", platform, "url"],
          `Bağlantı https:// ile başlamalı ve ${PLATFORM_LABEL[platform]} adresi olmalı.`,
        );
      const followers = parseCount(row.followers);
      if (followers === null)
        fail(["platform", platform, "followers"], "Takipçi sayısını yaz.");
      if (isPlatformUrl(platform, url) && followers !== null)
        platforms.push({ platform, url, followers });
    }

    return {
      handle,
      city: city ?? "",
      niche: niche ?? "",
      gender: gender ?? "other",
      bio,
      skills,
      platforms,
    };
  });

export type ProfileFormInput = z.input<typeof profileFormSchema>;
export type ProfileFormOutput = z.output<typeof profileFormSchema>;

/** FormData → profil formu girdisi. `withHandle` yalnız oluşturma formunda true. */
export function profileFields(
  formData: FormData,
  withHandle: boolean,
): ProfileFormInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  const platforms = Object.fromEntries(
    SOCIAL_PLATFORMS.map((platform) => [
      platform,
      {
        enabled: formData.get(`platform.${platform}.enabled`) === "on",
        url: text(`platform.${platform}.url`),
        followers: text(`platform.${platform}.followers`),
      },
    ]),
  ) as ProfileFormInput["platforms"];
  return {
    ...(withHandle ? { handle: text("handle") } : {}),
    city: text("city"),
    niche: text("niche"),
    gender: text("gender"),
    bio: text("bio"),
    skills: formData.getAll("skills").map(String),
    platforms,
  };
}

/** Zod hatalarını `platform.instagram.url` gibi anahtarlara göre ilk mesaja indirger. */
export function formErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

const TR_ASCII: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
};

/** Bağlı hesabın kullanıcı adından Martrin kullanıcı adı önerir (#132); uymazsa boş döner. */
export function suggestHandle(username: string | null | undefined): string {
  const handle = (username ?? "")
    .replace(/^@/, "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (char) => TR_ASCII[char] ?? "")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
  return HANDLE_PATTERN.test(handle) ? handle : "";
}
