"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  reviewInfluencerAction,
  reviewSpaceAction,
  type ReviewActionState,
} from "@/app/(panel)/yonetim/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { TYPE_LABELS } from "@/components/spaces/space-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { PendingInfluencer } from "@/server/admin/influencer-queue";
import type { PendingSpace } from "@/server/admin/space-queue";

type Review = (
  id: string,
  decision: "approve" | "reject",
  reason: string,
) => Promise<ReviewActionState>;

/** Prototip: Admin.tsx "Onay ve moderasyon kuyruğu" (#62); influencer profilleri #124. */
export function SpaceQueue({
  spaces,
  influencers,
}: {
  spaces: PendingSpace[];
  influencers: PendingInfluencer[];
}) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Card tone="white" className="grid content-start gap-3">
      <h2 className="font-display text-[20px] font-medium">
        Onay ve moderasyon kuyruğu
      </h2>
      <div aria-live="polite">
        {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      </div>
      {spaces.length || influencers.length ? (
        <>
          {spaces.map((space) => (
            <QueueItem
              key={space.id}
              id={space.id}
              heading={`Yeni alan: ${space.title}`}
              detail={`${space.ownerName} · ${space.city} · ${space.district} · ${TYPE_LABELS[space.type]}`}
              review={reviewSpaceAction}
              onDone={setNotice}
            />
          ))}
          {influencers.map((profile) => (
            <QueueItem
              key={profile.id}
              id={profile.id}
              heading={`Yeni influencer: @${profile.handle}`}
              detail={`${profile.displayName} · ${profile.city} · ${profile.niche}`}
              review={reviewInfluencerAction}
              onDone={setNotice}
            />
          ))}
        </>
      ) : (
        <p className="text-muted">Onay bekleyen ilan yok.</p>
      )}
    </Card>
  );
}

function QueueItem({
  id,
  heading,
  detail,
  review,
  onDone,
}: {
  id: string;
  heading: string;
  detail: string;
  review: Review;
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
        const result = await review(id, decision, reason);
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
      data-queue-id={id}
      className="grid gap-1.5 rounded-2xl border border-line p-4"
    >
      <b>{heading}</b>
      <p className="text-[14px] text-muted">{detail}</p>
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
