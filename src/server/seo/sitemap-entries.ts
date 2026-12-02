import { asc, eq } from "drizzle-orm";

import { db } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { influencerProfiles } from "@/db/schema/users";

/** Site haritası için yalnız yayındaki alanlar ve influencer handle'ları. */
export async function getSitemapEntries() {
  const [spaceRows, profileRows] = await Promise.all([
    db
      .select({ id: spaces.id, updatedAt: spaces.createdAt })
      .from(spaces)
      .where(eq(spaces.status, "active"))
      .orderBy(asc(spaces.createdAt)),
    db
      .select({ handle: influencerProfiles.handle })
      .from(influencerProfiles)
      .where(eq(influencerProfiles.status, "approved"))
      .orderBy(asc(influencerProfiles.handle)),
  ]);
  return {
    spaces: spaceRows,
    handles: profileRows.map((row) => row.handle),
  };
}
