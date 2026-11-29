import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell, FormMessage } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { authSearchParam, type AuthPageProps } from "@/lib/auth-search-params";

export const metadata: Metadata = {
  title: "Giriş yap | Martrin",
  robots: { index: false },
};

export default async function SignInPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const next = authSearchParam(params, "next");
  const signUpHref = next
    ? `/kayit?next=${encodeURIComponent(next)}`
    : "/kayit";

  return (
    <AuthShell
      title="Giriş yap"
      footer={
        <>
          <Link href="/sifremi-unuttum" className="underline">
            Şifremi unuttum
          </Link>
          <Link href={signUpHref} className="underline">
            Hesabın yok mu? Kayıt ol
          </Link>
        </>
      }
    >
      {authSearchParam(params, "sifre") === "degisti" ? (
        <FormMessage tone="success">
          Şifren değişti. Yeni şifrenle giriş yap.
        </FormMessage>
      ) : null}
      <SignInForm next={next} />
    </AuthShell>
  );
}
