import { and, asc, eq, isNotNull, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerPlatforms, packages } from "@/db/schema/influencers";
import { socialConnections } from "@/db/schema/social";
import { influencerProfiles } from "@/db/schema/users";
import {
  formErrors,
  profileFormSchema,
  type ProfileFormInput,
} from "@/lib/influencer-profile-form";
import { packageFormSchema, type PackageFormInput } from "@/lib/package-form";
import type { Platform } from "@/lib/search-params";

import { UUID_PATTERN } from "../spaces/get-by-id";

// Bu dosyadaki her sorgu influencer_profiles.user_id = oturumdaki kullanıcı koşulunu taşır (#18).

export type OwnPackage = {
  id: string;
  title: string;
  description: string;
  priceKurus: number;
  deliveryDays: number;
  active: boolean;
};

export type OwnProfile = {
  id: string;
  handle: string;
  city: string;
  niche: string;
  gender: string;
  bio: string;
  skills: string[];
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  platforms: { platform: Platform; url: string; followers: number }[];
  packages: OwnPackage[];
};

export type SaveResult =
  | { status: "saved"; handle?: string; id?: string }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "not_found" };

const packageColumns = {
  id: packages.id,
  title: packages.title,
  description: packages.description,
  priceKurus: packages.priceKurus,
  deliveryDays: packages.deliveryDays,
  active: packages.active,
};

// Drizzle sürücü hatasını "Failed query" hatasıyla sarar; PostgreSQL kodu `cause` içinde gelir.
function isUniqueViolation(error: unknown): boolean {
  for (let current = error; typeof current === "object" && current !== null;) {
    if ("code" in current && current.code === "23505") return true;
    current = "cause" in current ? current.cause : null;
  }
  return false;
}

export async function getOwnProfile(
  userId: string,
): Promise<OwnProfile | null> {
  const [profile] = await db
    .select({
      id: influencerProfiles.id,
      handle: influencerProfiles.handle,
      city: influencerProfiles.city,
      niche: influencerProfiles.niche,
      gender: influencerProfiles.gender,
      bio: influencerProfiles.bio,
      skills: influencerProfiles.skills,
      status: influencerProfiles.status,
      rejectionReason: influencerProfiles.rejectionReason,
    })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userId, userId))
    .limit(1);
  if (!profile) return null;
  const [platformRows, packageRows] = await Promise.all([
    db
      .select({
        platform: influencerPlatforms.platform,
        url: influencerPlatforms.url,
        followers: influencerPlatforms.followers,
      })
      .from(influencerPlatforms)
      .where(eq(influencerPlatforms.profileId, profile.id))
      .orderBy(asc(influencerPlatforms.platform)),
    db
      .select(packageColumns)
      .from(packages)
      .where(eq(packages.profileId, profile.id))
      .orderBy(asc(packages.priceKurus)),
  ]);
  return { ...profile, platforms: platformRows, packages: packageRows };
}

/** Profili oluşturur ya da günceller; platform listesini tek işlemde değiştirir. */
export async function saveOwnProfile(
  userId: string,
  input: ProfileFormInput,
): Promise<SaveResult> {
  const existing = await getOwnProfile(userId);
  // handle yalnız oluşturmada alınır; düzenlemede gönderilse bile yok sayılır.
  const fields = existing
    ? { ...input, handle: undefined }
    : { ...input, handle: input.handle ?? "" };
  const parsed = profileFormSchema.safeParse(fields);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  const { handle, platforms, gender, ...profile } = parsed.data;
  const genderValue = gender as "female" | "male" | "other";

  try {
    const profileId = await db.transaction(async (tx) => {
      let id = existing?.id;
      if (id) {
        await tx
          .update(influencerProfiles)
          .set({
            ...profile,
            gender: genderValue,
            // Reddedilen profil düzeltilince yeniden onaya düşer; onaylı profil yayında kalır (#124).
            ...(existing?.status === "rejected"
              ? { status: "pending" as const, rejectionReason: null }
              : {}),
          })
          .where(
            and(
              eq(influencerProfiles.id, id),
              eq(influencerProfiles.userId, userId),
            ),
          );
      } else {
        const [created] = await tx
          .insert(influencerProfiles)
          .values({
            ...profile,
            gender: genderValue,
            userId,
            handle: handle ?? "",
            status: "pending",
          })
          .returning({ id: influencerProfiles.id });
        id = created?.id;
      }
      if (!id) throw new Error("Profil kaydedilemedi.");
      await tx
        .delete(influencerPlatforms)
        .where(eq(influencerPlatforms.profileId, id));
      if (platforms.length)
        await tx
          .insert(influencerPlatforms)
          .values(platforms.map((row) => ({ ...row, profileId: id })));
      // Bağlı hesabın doğrulanmış takipçi sayısı, beyan edilen sayının yerine geçer (#21).
      await tx
        .update(influencerPlatforms)
        .set({ followers: sql`${socialConnections.followers}` })
        .from(socialConnections)
        .where(
          and(
            eq(influencerPlatforms.profileId, id),
            eq(socialConnections.userId, userId),
            eq(socialConnections.platform, influencerPlatforms.platform),
            isNotNull(socialConnections.followers),
          ),
        );
      return id;
    });
    return {
      status: "saved",
      id: profileId,
      handle: existing?.handle ?? handle,
    };
  } catch (error) {
    if (isUniqueViolation(error))
      return {
        status: "invalid",
        errors: { handle: "Bu kullanıcı adı alınmış." },
      };
    throw error;
  }
}

export async function getOwnPackage(
  userId: string,
  packageId: string,
): Promise<OwnPackage | null> {
  if (!UUID_PATTERN.test(packageId)) return null;
  const [row] = await db
    .select(packageColumns)
    .from(packages)
    .innerJoin(
      influencerProfiles,
      eq(influencerProfiles.id, packages.profileId),
    )
    .where(
      and(eq(packages.id, packageId), eq(influencerProfiles.userId, userId)),
    )
    .limit(1);
  return row ?? null;
}

/** Paket ekler (`packageId` null) ya da günceller; paket kullanıcının değilse `not_found`. */
export async function saveOwnPackage(
  userId: string,
  packageId: string | null,
  input: PackageFormInput,
): Promise<SaveResult> {
  const profile = await getOwnProfile(userId);
  if (!profile) return { status: "not_found" };
  if (packageId && !(await getOwnPackage(userId, packageId)))
    return { status: "not_found" };

  const parsed = packageFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };

  try {
    if (packageId) {
      await db
        .update(packages)
        .set(parsed.data)
        .where(
          and(eq(packages.id, packageId), eq(packages.profileId, profile.id)),
        );
      return { status: "saved", id: packageId };
    }
    const [created] = await db
      .insert(packages)
      .values({ ...parsed.data, profileId: profile.id })
      .returning({ id: packages.id });
    return { status: "saved", id: created?.id };
  } catch (error) {
    if (isUniqueViolation(error))
      return {
        status: "invalid",
        errors: { title: "Bu başlıkta bir paketin var." },
      };
    throw error;
  }
}
