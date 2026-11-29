"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import type { SpaceMap as SpaceMapComponent } from "./space-map";

const SpaceMap = dynamic(
  () => import("./space-map").then((module) => module.SpaceMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[420px] animate-pulse rounded-2xl bg-paper"
        aria-busy="true"
      />
    ),
  },
);

export function SpaceMapLoader(
  props: ComponentProps<typeof SpaceMapComponent>,
) {
  return <SpaceMap {...props} />;
}
