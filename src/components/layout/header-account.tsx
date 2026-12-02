"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { accountLinkFor } from "@/lib/permissions";

const BADGE_CLASS =
  "hidden size-11 place-items-center rounded-full bg-violet font-display font-semibold text-ink sm:grid";

/** Görünen addan en çok iki baş harf üretir: "Deneme Marka" → "DM". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("tr-TR"))
    .join("");
}

/** Header'ın sağındaki hesap alanı. Oturum istemcide okunur; statik sayfalar statik kalır. */
export function HeaderAccount() {
  const router = useRouter();
  const { data, isPending } = authClient.useSession();

  // Oturum okunurken yer tutucu: düzen kaymasın.
  if (isPending) return <span className="size-11" aria-hidden="true" />;

  if (!data) {
    return (
      <Link
        href="/giris"
        className="inline-flex h-11 items-center whitespace-nowrap rounded-2xl px-1 font-display text-[14px] text-white/85 transition hover:text-white sm:px-3 sm:text-[15px]"
      >
        Giriş yap
      </Link>
    );
  }

  const account = accountLinkFor(data.user.role);

  async function signOut() {
    await authClient.signOut();
    router.refresh();
  }

  return (
    <span className="flex items-center gap-2 sm:pl-2">
      {/* Dar ekranda yer yok: baş harfler 640px'ten itibaren görünür. */}
      {account ? (
        <Link
          href={account.href}
          title={`${data.user.name} · ${account.label}`}
          className={`${BADGE_CLASS} transition hover:bg-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime`}
        >
          <span className="sr-only">{account.label}</span>
          <span aria-hidden="true">{initials(data.user.name)}</span>
        </Link>
      ) : (
        <span title={data.user.name} className={BADGE_CLASS}>
          <span className="sr-only">{data.user.name}</span>
          <span aria-hidden="true">{initials(data.user.name)}</span>
        </span>
      )}
      <button
        type="button"
        onClick={signOut}
        className="inline-flex h-11 min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-2 font-display text-[15px] text-white/85 transition hover:text-white sm:px-3"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5 sm:hidden"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
          <path d="M10 17l-5-5 5-5" />
          <path d="M5 12h11" />
        </svg>
        <span className="sr-only sm:not-sr-only">Çıkış yap</span>
      </button>
    </span>
  );
}
