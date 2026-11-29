"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatTRY } from "@/lib/format-try";
import { quoteSpace, type SpacePrice } from "@/lib/space-price";

import { UNIT_LABELS } from "./space-card";

export function SpaceQuote({
  spaceId,
  prices,
}: {
  spaceId: string;
  prices: SpacePrice[];
}) {
  const [unit, setUnit] = useState(prices[0]?.unit);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const loginHref = `/giris?next=${encodeURIComponent(`/alan/${spaceId}`)}`;

  if (!unit)
    return (
      <div className="grid gap-4">
        <p className="text-[15px] text-muted">
          Bu alan için henüz fiyat girilmedi. Alan sahibinden teklif iste.
        </p>
        <Button href={loginHref} className="w-full">
          Teklif al
        </Button>
      </div>
    );

  const quote =
    startDate && endDate
      ? quoteSpace(prices, unit, startDate, endDate)
      : undefined;

  return (
    <div className="grid gap-4">
      <Select
        label="Fiyat birimi"
        value={unit}
        onChange={(event) => setUnit(event.target.value as SpacePrice["unit"])}
      >
        {prices.map((price) => (
          <option key={price.unit} value={price.unit}>
            {UNIT_LABELS[price.unit]} · {formatTRY(price.priceKurus)}
          </option>
        ))}
      </Select>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          type="date"
          label="Başlangıç"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <Input
          type="date"
          label="Bitiş"
          value={endDate}
          min={startDate || undefined}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </div>
      <div aria-live="polite" className="min-h-12">
        {!quote ? (
          <p className="text-[14px] text-muted">
            Toplam fiyatı görmek için tarih aralığı seç.
          </p>
        ) : "error" in quote ? (
          <p className="text-[14px] font-medium text-bad">{quote.error}</p>
        ) : (
          <div className="flex items-end justify-between gap-2">
            <span className="text-[14px] text-muted">
              {quote.units} {UNIT_LABELS[unit]} toplam
            </span>
            <output
              data-testid="space-quote-total"
              className="font-display text-[28px] font-semibold tabular-nums"
            >
              {formatTRY(quote.totalKurus)}
            </output>
          </div>
        )}
      </div>
      <Button href={loginHref} className="w-full">
        Sepete ekle
      </Button>
      <p className="text-[12px] text-muted">
        Platform hizmet bedeli satıcının hakedişinden düşülür. Gördüğün fiyat
        ödeyeceğin fiyattır.
      </p>
    </div>
  );
}
