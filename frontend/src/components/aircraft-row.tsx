import Link from "next/link";
import type { ReactNode } from "react";
import { peso } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import type { Aircraft } from "@/lib/types";
import { AircraftGlyph } from "./aircraft-glyph";
import { shortCity } from "./flight-search";

/** One aircraft as a line on a spec sheet: silhouette, identity, key numbers, and an action. */
export function AircraftRow({
  aircraft: a,
  href,
  aside,
  children,
}: {
  aircraft: Aircraft;
  href?: string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className="grid gap-x-6 gap-y-4 border-b border-rule py-5 sm:grid-cols-[4.5rem_1fr_auto]">
      <AircraftGlyph category={a.category} className="hidden size-[4.5rem] text-ink sm:block" title={categoryLabel[a.category]} />
      <div className="min-w-0">
        <h3 className="text-[1.0625rem] font-bold leading-snug">
          {href ? (
            <Link href={href} className="hover:text-magenta">
              {a.model}
            </Link>
          ) : (
            a.model
          )}
        </h3>
        <p className="text-sm text-ink-2">
          <span className="code text-ink">{a.registrationNo}</span>, {categoryLabel[a.category].toLowerCase()} flown by {a.operatorName}
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem]">
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Seats</dt>
            <dd className="tnum font-bold">{a.seatCapacity}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Cruise</dt>
            <dd className="tnum font-bold">{a.cruiseSpeedKts} kt</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Range</dt>
            <dd className="tnum font-bold">{a.rangeNm.toLocaleString("en-PH")} nm</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Based at</dt>
            <dd>
              <span className="code">{a.homeAirport.code}</span> {shortCity(a.homeAirport.city)}
            </dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-ink-3">Rate</dt>
            <dd className="tnum font-bold">{peso(a.hourlyRate)}/h</dd>
          </div>
        </dl>
        {children}
      </div>
      {aside && <div className="flex flex-col gap-2 sm:items-end sm:text-right">{aside}</div>}
    </article>
  );
}
