import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Şifreni sıfırla | Martrin",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Şifreni sıfırla">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
