import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";

/** Geçerli isteğin oturumundaki kullanıcı; rol her istekte veritabanından okunur. */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/**
 * Korumalı sayfanın en başında çağrılır. Oturum yoksa girişe yönlendirir,
 * rol izinli değilse 403 (forbidden) verir; izinliyse kullanıcıyı döndürür.
 */
export async function requireRole(path: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/giris?next=${encodeURIComponent(path)}`);
  if (!canAccess(user.role, path)) forbidden();
  return user;
}
