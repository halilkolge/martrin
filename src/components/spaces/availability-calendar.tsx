"use client";

import { useState } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/components/ui/utils";
import {
  dayStatus,
  formatMonth,
  isDay,
  monthGrid,
  shiftMonth,
  type BusyRange,
  type DayRange,
} from "@/lib/availability";

const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];
const STATUS_TEXT = { busy: "Dolu", option: "Opsiyonlu" } as const;

/** Ay takvimi (#25, prototip SpaceDetail "Müsaitlik"): boş / dolu / opsiyonlu / seçim. */
export function AvailabilityCalendar({
  busy,
  today,
  selection,
}: {
  busy: readonly BusyRange[];
  today: string;
  selection?: Partial<DayRange>;
}) {
  const firstMonth = today.slice(0, 7);
  const [month, setMonth] = useState(firstMonth);
  const { offset, days } = monthGrid(month);
  const start =
    selection?.start && isDay(selection.start) ? selection.start : null;
  const end =
    selection?.end && isDay(selection.end) ? selection.end : (start ?? null);
  const selected = (day: string) =>
    start !== null && end !== null && day >= start && day <= end;

  return (
    <Card tone="white" className="grid gap-4" style={{ padding: "1.25rem" }}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-[20px] font-medium">
          Müsaitlik · {formatMonth(month)}
        </h2>
        <ul className="flex flex-wrap gap-3 text-[13px] text-muted">
          <Legend className="border border-line bg-paper">Boş</Legend>
          <Legend className="bg-line">Dolu</Legend>
          <Legend className="bg-violet-soft">Opsiyonlu</Legend>
          <Legend className="bg-lime">Seçimin</Legend>
        </ul>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, -1))}
          disabled={month <= firstMonth}
          className="rounded-xl px-3 py-1.5 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-violet disabled:text-muted disabled:no-underline"
        >
          ‹ Önceki ay
        </button>
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="rounded-xl px-3 py-1.5 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-violet"
        >
          Sonraki ay ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[13px]">
        {WEEKDAYS.map((name) => (
          <div key={name} aria-hidden className="py-1 font-bold text-muted">
            {name}
          </div>
        ))}
      </div>
      <ol
        aria-label={`${formatMonth(month)} günleri`}
        className="grid grid-cols-7 gap-1 text-center text-[13px] tabular-nums"
      >
        {days.map((day, index) => {
          const status = dayStatus(day, busy);
          const past = day < today;
          return (
            <li
              key={day}
              data-day={day}
              data-status={status ?? "free"}
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              className={cn(
                "rounded py-2",
                selected(day)
                  ? "bg-lime font-bold"
                  : status === "busy"
                    ? "bg-line text-muted line-through"
                    : status === "option"
                      ? "bg-violet-soft text-violet-ink"
                      : "border border-line bg-paper",
                past && "opacity-50",
              )}
            >
              {Number(day.slice(8))}
              <span className="sr-only">
                {status ? `, ${STATUS_TEXT[status]}` : ", Boş"}
                {selected(day) ? ", seçimin" : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Legend({
  className,
  children,
}: {
  className: string;
  children: string;
}) {
  return (
    <li className="flex items-center gap-1">
      <i
        aria-hidden
        className={cn("inline-block size-3 rounded-sm", className)}
      />
      {children}
    </li>
  );
}
