"use client";

import Image from "next/image";
import { useState } from "react";
import { aircraftPhoto } from "@/lib/aircraft-photos";
import type { AircraftCategory } from "@/lib/types";
import { AircraftArt, artKind } from "./art/aircraft-art";
import { cx } from "./ui";

/**
 * The picture of an aircraft: the operator's own photo when they have added one, otherwise a
 * real photo of the same model, otherwise a FLYNX illustration of the closest class of aircraft.
 */
export function AircraftVisual({
  aircraft,
  className,
  bank,
  fit,
  zoom,
  sizes = "(min-width: 640px) 16rem, 100vw",
  priority,
}: {
  aircraft: { category: AircraftCategory; model: string; imageUrl?: string | null };
  className?: string;
  bank?: number;
  fit?: "meet" | "slice";
  zoom?: number;
  /** How wide the picture shows, for picking the photo size to load. */
  sizes?: string;
  priority?: boolean;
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
  const photo = aircraftPhoto(aircraft.model);
  if (photo) {
    return <Image src={photo.src} alt="" sizes={sizes} priority={priority} placeholder="blur" className={cx("object-cover", className)} />;
  }
  return <AircraftArt kind={artKind(aircraft.category, aircraft.model)} className={className} bank={bank} fit={fit} zoom={zoom} />;
}
