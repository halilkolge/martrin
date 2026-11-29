import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { authSearchParam, type AuthPageProps } from "@/lib/auth-search-params";

export const metadata: Metadata = {
  title: "Hesap aç | Martrin",
  robots: { index: false },
};

export default async function SignUpPage({ searchParams }: AuthPageProps) {
  const next = authSearchParam(await searchParams, "next");
  const signInHref = next
    ? `/giris?next=${encodeURIComponent(next)}`
    : "/giris";

  return (
    <AuthShell
      title="Hesap aç"
      footer={
        <Link href={signInHref} className="underline">
          Hesabın var mı? Giriş yap
        </Link>
      }
    >
      <SignUpForm next={next} />
    </AuthShell>
  );
}
