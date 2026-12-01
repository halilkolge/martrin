"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  cancelOptionAction,
  placeOptionAction,
  type OptionActionState,
} from "@/app/alan/[id]/actions";
import { FormMessage, GENERIC_ERROR } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import {
  OPTION_HOURS,
  SIGN_IN_FOR_OPTION,
  formatDay,
  formatMoment,
} from "@/lib/availability";
import type { CalendarEntry } from "@/server/spaces/availability";

/** Reklam verenin opsiyon koyup kaldırdığı bölüm (#25); tarihler fiyat kartındaki seçimden gelir. */
export function SpaceOptionPanel({
  spaceId,
  start,
  end,
  canOption,
  myOptions,
}: {
  spaceId: string;
  start: string;
  end: string;
  canOption: boolean;
  myOptions: CalendarEntry[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<OptionActionState>({});

  if (!canOption)
    return <p className="text-[13px] text-muted">{SIGN_IN_FOR_OPTION}</p>;

  function run(action: () => Promise<OptionActionState>) {
    startTransition(async () => {
      try {
        const result = await action();
        setState(result);
        if (!result.errors) router.refresh();
      } catch {
        setState({ errors: { form: GENERIC_ERROR } });
      }
    });
  }

  const error =
    state.errors?.form ?? state.errors?.start ?? state.errors?.end ?? null;

  return (
    <div className="grid gap-3">
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {state.expiresAt ? (
        <FormMessage tone="success">
          Opsiyon koyuldu. {formatMoment(new Date(state.expiresAt))} tarihine
          kadar senin için ayrıldı.
        </FormMessage>
      ) : null}
      {state.removed ? (
        <FormMessage tone="success">Opsiyon kaldırıldı.</FormMessage>
      ) : null}
      {myOptions.map((option) => (
        <div
          key={option.id}
          className="grid gap-2 rounded-xl bg-violet-soft px-4 py-3 text-[14px] text-violet-ink"
        >
          <span>
            Opsiyonun: <b>{formatDay(option.start)}</b> –{" "}
            <b>{formatDay(option.end)}</b>
            {option.expiresAt
              ? ` · ${formatMoment(new Date(option.expiresAt))} tarihine kadar`
              : null}
          </span>
          <Button
            variant="ghost"
            size="sm"
            loading={pending}
            onClick={() => run(() => cancelOptionAction(option.id))}
          >
            Opsiyonu kaldır
          </Button>
        </div>
      ))}
      {myOptions.length ? null : (
        <Button
          variant="outline"
          className="w-full"
          loading={pending}
          onClick={() => run(() => placeOptionAction(spaceId, start, end))}
        >
          Opsiyon koy ({OPTION_HOURS} saat)
        </Button>
      )}
    </div>
  );
}
