import { and, desc, eq, ne, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { influencerPlatforms, packages } from "@/db/schema/influencers";
import { influencerProfiles, users } from "@/db/schema/users";
import type { Platform } from "@/lib/search-params";

export type InfluencerDetail = {
  id: string;
  displayName: string;
  handle: string;
  city: string;
  niche: string;
  bio: string;
  avatarUrl: string | null;
  skills: string[];
  verified: boolean;
  platforms: { platform: Platform; followers: number; url: string }[];
  packages: {
    id: string;
    title: string;
    description: string;
    priceKurus: number;
    deliveryDays: number;
  }[];
};

export type SimilarInfluencer = {
  id: string;
  displayName: string;
  handle: string;
  city: string;
  niche: string;
  avatarUrl: string | null;
  totalFollowers: number;
  platforms: Platform[];
  minPriceKurus: number | null;
  verified: boolean;
};

const followerCount = sql<number>`coalesce((
  select sum("influencer_platforms"."followers")::int
  from "influencer_platforms"
  where "influencer_platforms"."profile_id" = "influencer_profiles"."id"
), 0)`;

const platformList = sql<Platform[]>`coalesce((
  select array_agg("influencer_platforms"."platform" order by "influencer_platforms"."platform")
  from "influencer_platforms"
  where "influencer_platforms"."profile_id" = "influencer_profiles"."id"
), ARRAY[]::social_platform[])`;

const lowestPackagePrice = sql<number | null>`(
  select min("packages"."price_kurus")
  from "packages"
  where "packages"."profile_id" = "influencer_profiles"."id"
    and "packages"."active" = true
)`;

/** Kişi iletişim/kimlik alanlarını seçmeden herkese açık profili ve paketlerini getirir. */
export async function getInfluencerByHandle(handle: string): Promise<{
  influencer: InfluencerDetail;
  similar: SimilarInfluencer[];
} | null> {
  const [profile] = await db
    .select({
      id: influencerProfiles.id,
      displayName: users.displayName,
      handle: influencerProfiles.handle,
      city: influencerProfiles.city,
      niche: influencerProfiles.niche,
      bio: influencerProfiles.bio,
      avatarUrl: influencerProfiles.avatarUrl,
      skills: influencerProfiles.skills,
      verified: influencerProfiles.verified,
    })
    .from(influencerProfiles)
    .innerJoin(users, eq(influencerProfiles.userId, users.id))
    .where(
      and(
        eq(influencerProfiles.handle, handle),
        eq(influencerProfiles.status, "approved"),
      ),
    )
    .limit(1);

  if (!profile) return null;

  const [platformRows, packageRows, similar] = await Promise.all([
    db
      .select({
        platform: influencerPlatforms.platform,
        followers: influencerPlatforms.followers,
        url: influencerPlatforms.url,
      })
      .from(influencerPlatforms)
      .where(eq(influencerPlatforms.profileId, profile.id))
      .orderBy(influencerPlatforms.platform),
    db
      .select({
        id: packages.id,
        title: packages.title,
        description: packages.description,
        priceKurus: packages.priceKurus,
        deliveryDays: packages.deliveryDays,
      })
      .from(packages)
      .where(and(eq(packages.profileId, profile.id), eq(packages.active, true)))
      .orderBy(packages.priceKurus),
    db
      .select({
        id: influencerProfiles.id,
        displayName: users.displayName,
        handle: influencerProfiles.handle,
        city: influencerProfiles.city,
        niche: influencerProfiles.niche,
        avatarUrl: influencerProfiles.avatarUrl,
        totalFollowers: followerCount,
        platforms: platformList,
        minPriceKurus: lowestPackagePrice,
        verified: influencerProfiles.verified,
      })
      .from(influencerProfiles)
      .innerJoin(users, eq(influencerProfiles.userId, users.id))
      .where(
        and(
          eq(influencerProfiles.niche, profile.niche),
          ne(influencerProfiles.id, profile.id),
          eq(influencerProfiles.status, "approved"),
        ),
      )
      .orderBy(desc(followerCount), influencerProfiles.handle)
      .limit(4),
  ]);

  return {
    influencer: { ...profile, platforms: platformRows, packages: packageRows },
    similar,
  };
}
