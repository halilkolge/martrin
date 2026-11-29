import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell, FormMessage } from "@/components/auth/auth-shell";
import {
  EXPIRED_LINK,
  ResetPasswordForm,
} from "@/components/auth/reset-password-form";
import { authSearchParam, type AuthPageProps } from "@/lib/auth-search-params";

export const metadata: Metadata = {
  title: "Yeni şifre belirle | Martrin",
  robots: { index: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: AuthPageProps) {
  const params = await searchParams;
  const token = authSearchParam(params, "token");

  return (
    <AuthShell title="Yeni şifre belirle">
      {token && !authSearchParam(params, "error") ? (
        <ResetPasswordForm token={token} />
      ) : (
        <>
          <FormMessage tone="error">{EXPIRED_LINK}</FormMessage>
          <Link href="/sifremi-unuttum" className="underline">
            Şifremi unuttum
          </Link>
        </>
      )}
    </AuthShell>
  );
}
