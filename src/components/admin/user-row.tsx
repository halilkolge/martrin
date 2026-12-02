"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  changeRoleAction,
  setSuspendedAction,
  type UserActionState,
} from "@/app/(panel)/yonetim/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/permissions";
import type { AdminUserRow } from "@/server/admin/users";

const day = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

/** Kullanıcı satırı: rol değiştirme ve askıya alma (#135). Kendi satırında işlem yok. */
export function UserRow({ user, self }: { user: AdminUserRow; self: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState<Role>(user.role);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  const suspended = Boolean(user.suspendedAt);

  function run(action: () => Promise<UserActionState>, ok: string) {
    startTransition(async () => {
      try {
        const result = await action();
        setMessage(result.done ? { ok } : { error: result.error });
        if (result.done) router.refresh();
      } catch {
        setMessage({ error: GENERIC_ERROR });
      }
    });
  }

  return (
    <li
      data-user-email={user.email}
      className="grid gap-3 rounded-2xl border border-line p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <b className="block break-words">{user.displayName}</b>
          <span className="break-all text-[14px] text-muted">
            {user.email} · {day.format(user.createdAt)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {self ? <Badge variant="info">Sen</Badge> : null}
          <Badge>{ROLE_LABELS[user.role]}</Badge>
          {suspended ? <Badge variant="warning">Askıda</Badge> : null}
        </div>
      </div>
      {message.error ? (
        <FormMessage tone="error">{message.error}</FormMessage>
      ) : null}
      {message.ok ? (
        <FormMessage tone="success">{message.ok}</FormMessage>
      ) : null}
      {self ? null : (
        <div className="flex flex-wrap items-end gap-2">
          <Select
            label={`Rol · ${user.email}`}
            labelClassName="sr-only"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            containerClassName="min-w-44"
          >
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button
            variant="dark"
            size="sm"
            loading={pending}
            disabled={role === user.role}
            onClick={() =>
              run(() => changeRoleAction(user.id, role), "Rol değişti.")
            }
          >
            Rolü kaydet
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              run(
                () => setSuspendedAction(user.id, !suspended),
                suspended ? "Askıdan çıkarıldı." : "Askıya alındı.",
              )
            }
          >
            {suspended ? "Askıdan çıkar" : "Askıya al"}
          </Button>
        </div>
      )}
    </li>
  );
}
