import { redirect } from "next/navigation";

import { homeFor } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/session";

/** Girişten sonraki ortak durak: kullanıcıyı rolünün açılış sayfasına gönderir (#122). */
export default async function PanelHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/giris?next=%2Fpanel");
  redirect(homeFor(user.role));
}
