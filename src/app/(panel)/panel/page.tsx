import { redirect } from "next/navigation";

import { homeFor } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/session";
import { getOwnProfile } from "@/server/influencers/owner";

/** Girişten sonraki ortak durak: kullanıcıyı rolünün açılış sayfasına gönderir (#122). */
export default async function PanelHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/giris?next=%2Fpanel");
  // Profili olmayan influencer önce hesabını tamamlar: platformlar, kategori, şehir (#125).
  if (user.role === "influencer" && !(await getOwnProfile(user.id)))
    redirect("/panel/satici/profil");
  redirect(homeFor(user.role));
}
