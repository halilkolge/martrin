"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { reviewSpaceAction } from "@/app/(panel)/yonetim/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { TYPE_LABELS } from "@/components/spaces/space-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { PendingSpace } from "@/server/admin/space-queue";

/** Prototip: Admin.tsx "Onay ve moderasyon kuyruğu" (#62). */
export function SpaceQueue({ spaces }: { spaces: PendingSpace[] }) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Card tone="white" className="grid content-start gap-3">
      <h2 className="font-display text-[20px] font-medium">
        Onay ve moderasyon kuyruğu
      </h2>
      <div aria-live="polite">
        {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      </div>
      {spaces.length ? (
        spaces.map((space) => (
          <QueueItem key={space.id} space={space} onDone={setNotice} />
        ))
      ) : (
        <p className="text-muted">Onay bekleyen ilan yok.</p>
      )}
    </Card>
  );
}

function QueueItem({
  space,
  onDone,
}: {
  space: PendingSpace;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function decide(decision: "approve" | "reject") {
    startTransition(async () => {
      try {
        const result = await reviewSpaceAction(space.id, decision, reason);
        setErrors(result.errors ?? {});
        if (result.done) {
          onDone(result.done === "approve" ? "Onaylandı." : "Reddedildi.");
          router.refresh();
        }
      } catch {
        setErrors({ form: GENERIC_ERROR });
      }
    });
  }

  return (
    <article
      data-queue-space-id={space.id}
      className="grid gap-1.5 rounded-2xl border border-line p-4"
    >
      <b>Yeni alan: {space.title}</b>
      <p className="text-[14px] text-muted">
        {space.ownerName} · {space.city} · {space.district} ·{" "}
        {TYPE_LABELS[space.type]}
      </p>
      {errors.form ? (
        <FormMessage tone="error">{errors.form}</FormMessage>
      ) : null}
      {rejecting ? (
        <div className="mt-1 grid gap-2">
          <Textarea
            label="Red gerekçesi"
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={errors.reason}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="dark"
              size="sm"
              loading={pending}
              onClick={() => decide("reject")}
            >
              Reddet
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRejecting(false)}
            >
              Vazgeç
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            variant="dark"
            size="sm"
            loading={pending}
            onClick={() => decide("approve")}
          >
            Onayla
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRejecting(true)}
          >
            Reddet
          </Button>
        </div>
      )}
    </article>
  );
}
