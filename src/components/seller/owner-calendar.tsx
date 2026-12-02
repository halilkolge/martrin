"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import {
  blockDatesAction,
  removeBlockAction,
  type BlockActionState,
} from "@/app/(panel)/panel/satici/alanlar/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { AvailabilityCalendar } from "@/components/spaces/availability-calendar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatDay,
  formatMoment,
  rangeSchema,
  type BusyRange,
} from "@/lib/availability";
import { formErrors } from "@/lib/influencer-profile-form";
import type { CalendarEntry } from "@/server/spaces/availability";

/** Alan sahibinin takvimi (#25): tarih bloke etme, blokeler ve etkin opsiyonlar. */
export function OwnerCalendar({
  spaceId,
  busy,
  blocks,
  options,
  today,
}: {
  spaceId: string;
  busy: BusyRange[];
  blocks: CalendarEntry[];
  options: CalendarEntry[];
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [state, setState] = useState<BlockActionState>({});

  function run(action: () => Promise<BlockActionState>, reset = false) {
    startTransition(async () => {
      try {
        const result = await action();
        setState(result);
        if (result.errors) return;
        if (reset) {
          setStart("");
          setEnd("");
        }
        router.refresh();
      } catch {
        setState({ errors: { form: GENERIC_ERROR } });
      }
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = rangeSchema(today).safeParse({ start, end });
    if (!parsed.success) {
      setState({ errors: formErrors(parsed.error) });
      return;
    }
    run(() => blockDatesAction(spaceId, start, end), true);
  }

  const errors = state.errors ?? {};

  return (
    <div className="grid gap-6">
      <AvailabilityCalendar
        busy={busy}
        today={today}
        selection={{ start, end }}
      />

      <Card tone="white" className="grid gap-4">
        <h2 className="font-display text-[20px] font-medium">
          Tarihleri bloke et
        </h2>
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          {errors.form ? (
            <FormMessage tone="error">{errors.form}</FormMessage>
          ) : null}
          {state.saved ? (
            <FormMessage tone="success">Bloke edildi.</FormMessage>
          ) : null}
          {state.removed ? (
            <FormMessage tone="success">Bloke kaldırıldı.</FormMessage>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Başlangıç tarihi"
              type="date"
              value={start}
              min={today}
              onChange={(event) => setStart(event.target.value)}
              error={errors.start}
            />
            <Input
              label="Bitiş tarihi"
              type="date"
              value={end}
              min={start || today}
              onChange={(event) => setEnd(event.target.value)}
              error={errors.end}
            />
          </div>
          <Button
            type="submit"
            loading={pending}
            className="justify-self-start"
          >
            Tarihleri bloke et
          </Button>
        </form>
      </Card>

      <Card tone="white" className="grid gap-3">
        <h2 className="font-display text-[20px] font-medium">Blokeler</h2>
        {blocks.length ? (
          <ul className="grid gap-2">
            {blocks.map((block) => (
              <li
                key={block.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
              >
                <span>
                  {formatDay(block.start)} – {formatDay(block.end)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={pending}
                  onClick={() => run(() => removeBlockAction(block.id))}
                  aria-label={`${formatDay(block.start)} – ${formatDay(block.end)} blokesini kaldır`}
                >
                  Kaldır
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Bloke edilmiş tarih yok.</p>
        )}
      </Card>

      <Card tone="white" className="grid gap-3">
        <h2 className="font-display text-[20px] font-medium">Opsiyonlar</h2>
        {options.length ? (
          <ul className="grid gap-2">
            {options.map((option) => (
              <li key={option.id} className="text-[15px]">
                {formatDay(option.start)} – {formatDay(option.end)}
                {option.expiresAt ? (
                  <span className="text-muted">
                    {" "}
                    · {formatMoment(new Date(option.expiresAt))} tarihinde düşer
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Etkin opsiyon yok.</p>
        )}
      </Card>
    </div>
  );
}
