import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

/** Giriş, kayıt ve şifre sayfalarının ortak çerçevesi. */
export function AuthShell({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid place-items-center px-4 py-12 sm:px-8">
      <Card tone="white" className="grid w-full max-w-md gap-6">
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">
          {title}
        </h1>
        {children}
        {footer ? (
          <div className="grid gap-2 text-[14px] text-muted">{footer}</div>
        ) : null}
      </Card>
    </div>
  );
}

/** Sunucudan dönen form hatası ya da bilgi mesajı. */
export function FormMessage({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-xl bg-rose-soft px-4 py-3 text-[14px] text-rose-ink"
          : "rounded-xl bg-mint-soft px-4 py-3 text-[14px] text-mint-ink"
      }
    >
      {children}
    </p>
  );
}

export const GENERIC_ERROR = "Bir sorun oluştu. Biraz sonra tekrar dene.";
export const RATE_LIMIT_ERROR =
  "Çok fazla deneme yaptın. Bir dakika sonra tekrar dene.";
