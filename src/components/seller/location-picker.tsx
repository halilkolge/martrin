"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { Input } from "@/components/ui/input";

const LocationPickerMap = dynamic(
  () =>
    import("./location-picker-map").then((module) => module.LocationPickerMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[320px] animate-pulse rounded-2xl bg-paper"
        aria-busy="true"
      />
    ),
  },
);

function parse(value: string): number | null {
  const number = Number(value.replace(",", "."));
  return value.trim() && Number.isFinite(number) ? number : null;
}

/** Harita pini + elle yazılabilen enlem/boylam (#23). Değerler `lat` ve `lng` adıyla gönderilir. */
export function LocationPicker({
  defaultLat,
  defaultLng,
  error,
}: {
  defaultLat: string;
  defaultLng: string;
  error?: string;
}) {
  const [lat, setLat] = useState(defaultLat);
  const [lng, setLng] = useState(defaultLng);
  const latNumber = parse(lat);
  const lngNumber = parse(lng);
  const point: [number, number] | null =
    latNumber !== null && lngNumber !== null ? [latNumber, lngNumber] : null;

  return (
    <fieldset className="grid gap-3">
      <legend className="font-display text-sm font-medium">Konum</legend>
      <p className="text-sm text-muted">Haritada alanın yerine tıkla.</p>
      <LocationPickerMap
        point={point}
        onPick={(nextLat, nextLng) => {
          setLat(nextLat.toFixed(6));
          setLng(nextLng.toFixed(6));
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          name="lat"
          label="Enlem"
          inputMode="decimal"
          value={lat}
          onChange={(event) => setLat(event.target.value)}
        />
        <Input
          name="lng"
          label="Boylam"
          inputMode="decimal"
          value={lng}
          onChange={(event) => setLng(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
