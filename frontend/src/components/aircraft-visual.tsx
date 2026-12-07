"use client";

import { useState } from "react";
import type { AircraftCategory } from "@/lib/types";
import { AircraftArt, artKind } from "./art/aircraft-art";
import { cx } from "./ui";

/**
 * The picture of an aircraft: the operator's own photo when they have added one,
 * otherwise a FLYNX illustration of the closest class of aircraft.
 */
export function AircraftVisual({
  aircraft,
  className,
  bank,
  fit,
  zoom,
}: {
  aircraft: { category: AircraftCategory; model: string; imageUrl?: string | null };
  className?: string;
  bank?: number;
  fit?: "meet" | "slice";
  zoom?: number;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const url = aircraft.imageUrl?.trim();
  if (url && broken !== url) {
    return (
      // Operators can paste an image from any host, which next/image would need listed in advance.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(url)} className={cx("object-cover", className)} />
    );
  }
  return <AircraftArt kind={artKind(aircraft.category, aircraft.model)} className={className} bank={bank} fit={fit} zoom={zoom} />;
}
