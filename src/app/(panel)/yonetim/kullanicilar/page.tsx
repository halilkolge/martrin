import type { Metadata } from "next";

import { UserRow } from "@/components/admin/user-row";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/permissions";
import { requireRole } from "@/server/auth/session";
import { listUserActions, listUsers } from "@/server/admin/users";

export const metadata: Metadata = {
  title: "Kullanıcılar | Martrin",
  robots: { index: false },
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const moment = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

const roleName = (value: string | null) =>
  value && value in ROLE_LABELS ? ROLE_LABELS[value as Role] : (value ?? "—");

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const admin = await requireRole("/yonetim/kullanicilar");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const role = typeof params.rol === "string" ? params.rol : "";
  const [users, actions] = await Promise.all([
    listUsers({ q, role }),
    listUserActions(),
  ]);

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <div>
        <div className="text-[14px] text-muted">Yönetim</div>
        <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
          Kullanıcılar
        </h1>
      </div>

      <Card tone="white" className="grid gap-4">
        <form
          role="search"
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end"
        >
          <Input
            name="q"
            label="E-posta ya da ad"
            defaultValue={q}
            autoComplete="off"
          />
          <Select name="rol" label="Rol" defaultValue={role}>
            <option value="">Hepsi</option>
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button type="submit">Ara</Button>
        </form>
        {users.length ? (
          <ul className="grid gap-3">
            {users.map((user) => (
              <UserRow key={user.id} user={user} self={user.id === admin.id} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Aramana uyan kullanıcı yok.</p>
        )}
        {users.length === 50 ? (
          <p className="text-[13px] text-muted">
            En yeni 50 kullanıcı gösteriliyor. Aramayı daralt.
          </p>
        ) : null}
      </Card>

      <Card tone="white" className="grid gap-3">
        <h2 className="font-display text-[20px] font-medium">Son işlemler</h2>
        {actions.length ? (
          <ul className="grid gap-2 text-[14px]">
            {actions.map((item) => (
              <li
                key={item.id}
                className="border-b border-line pb-2 last:border-0 last:pb-0"
              >
                <b>{item.adminName ?? "Silinmiş yönetici"}</b> ·{" "}
                <span className="break-all">{item.userEmail}</span> ·{" "}
                {item.action === "role"
                  ? `rol ${roleName(item.fromValue)} → ${roleName(item.toValue)}`
                  : item.action === "suspend"
                    ? "askıya alındı"
                    : "askıdan çıkarıldı"}{" "}
                <span className="text-muted">
                  · {moment.format(item.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Henüz işlem yok.</p>
        )}
      </Card>
    </div>
  );
}
