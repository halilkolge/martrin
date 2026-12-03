"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { decideAction } from "@/app/ilanlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APPLICATION_STATUS } from "@/lib/brief-form";
import { formatTRY } from "@/lib/format-try";
import type { ApplicationView } from "@/server/briefs/briefs";

/** İlan sahibinin gördüğü başvurular; bekleyenlere kabul ya da ret. */
export function ApplicationList({
  applications,
}: {
  applications: ApplicationView[];
}) {
  if (!applications.length)
    return <p className="text-muted">Henüz başvuru yok.</p>;
  return (
    <ul className="grid gap-3">
      {applications.map((item) => (
        <ApplicationItem key={item.id} item={item} />
      ))}
    </ul>
  );
}

function ApplicationItem({ item }: { item: ApplicationView }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const status = APPLICATION_STATUS[item.status];

  function decide(decision: "accept" | "reject") {
    startTransition(async () => {
      try {
        const result = await decideAction(item.id, decision);
        setError(result.errors?.form);
        if (result.savedId) router.refresh();
      } catch {
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <li
      data-application-id={item.id}
      className="grid gap-2 rounded-2xl bg-paper p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b>{item.sellerName}</b>
        <span className="font-display font-semibold tabular-nums">
          {formatTRY(item.priceKurus)}
        </span>
      </div>
      <p className="text-[14px] text-muted">{item.message}</p>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {item.status === "pending" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="dark"
            size="sm"
            loading={pending}
            onClick={() => decide("accept")}
          >
            Kabul et
          </Button>
          <Button variant="outline" size="sm" onClick={() => decide("reject")}>
            Reddet
          </Button>
        </div>
      ) : (
        <Badge variant={status.variant}>{status.label}</Badge>
      )}
    </li>
  );
}
