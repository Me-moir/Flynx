import Link from "next/link";
import type { ReactNode } from "react";
import { peso } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import type { Aircraft } from "@/lib/types";
import { AircraftVisual } from "./aircraft-visual";
import { shortCity } from "./flight-search";
import { cx } from "./ui";

function Specs({ a, className }: { a: Aircraft; className?: string }) {
  return (
    <dl className={cx("grid grid-cols-3 gap-2", className)}>
      {(
        [
          ["Seats", a.seatCapacity],
          ["Cruise", `${a.cruiseSpeedKts} kt`],
          ["Range", `${a.rangeNm.toLocaleString("en-PH")} nm`],
        ] as const
      ).map(([k, v]) => (
        <div key={k} className="rounded-[14px] bg-ink/4.5 px-3 py-2">
          <dt className="text-[0.72rem] text-ink-3">{k}</dt>
          <dd className="text-[0.9rem] font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One aircraft as a wide card: its picture, identity, key numbers and an action (search results). */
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
    <article className="glass grid overflow-hidden rounded-[26px] p-2 sm:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)_auto]">
      <div className="relative aspect-2/1 self-center overflow-hidden rounded-[20px]">
        <AircraftVisual aircraft={a} className="absolute inset-0 h-full w-full" />
      </div>
      <div className="min-w-0 px-3 pb-3 pt-4 sm:px-5 sm:py-3">
        <h3 className="font-semiwide text-[1.1rem] font-semibold leading-snug">
          {href ? (
            <Link href={href} className="hover:text-accent">
              {a.model}
            </Link>
          ) : (
            a.model
          )}
        </h3>
        <p className="mt-0.5 text-sm text-ink-2">
          <span className="code text-ink">{a.registrationNo}</span>, {categoryLabel[a.category].toLowerCase()} flown by {a.operatorName}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-2">
          <span>
            <span className="font-semibold text-ink">{a.seatCapacity}</span> seats
          </span>
          <span>
            <span className="font-semibold text-ink">{a.cruiseSpeedKts}</span> kt cruise
          </span>
          <span>
            <span className="font-semibold text-ink">{a.rangeNm.toLocaleString("en-PH")}</span> nm range
          </span>
          <span>
            Based at <span className="code text-ink">{a.homeAirport.code}</span> {shortCity(a.homeAirport.city)}
          </span>
          <span>
            <span className="font-semibold text-ink">{peso(a.hourlyRate)}</span> per hour
          </span>
        </p>
        {children}
      </div>
      {aside && (
        <div className="flex flex-col gap-1.5 border-t border-rule px-3 pb-2 pt-4 sm:col-span-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-4 lg:col-span-1 lg:flex-col lg:flex-nowrap lg:items-end lg:justify-center lg:border-l lg:border-t-0 lg:px-6 lg:py-3 lg:text-right">
          {aside}
        </div>
      )}
    </article>
  );
}

/** One aircraft as a tile in a grid (the fleet, the landing page). The whole tile opens the aircraft. */
export function AircraftCard({ aircraft: a, href }: { aircraft: Aircraft; href: string }) {
  return (
    <article className="glass group relative flex flex-col overflow-hidden rounded-[26px] p-2">
      <div className="relative aspect-2/1 overflow-hidden rounded-[20px]">
        <AircraftVisual aircraft={a} className="absolute inset-0 h-full w-full" />
        <span className="glass-on-art absolute left-3 top-3 rounded-full px-2.5 py-1 text-[0.75rem] font-[560]">{categoryLabel[a.category]}</span>
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <h3 className="font-semiwide text-[1.08rem] font-semibold leading-snug">
          <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-[26px] focus-visible:after:outline-2 focus-visible:after:outline-blue group-hover:text-accent">
            {a.model}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-sm text-ink-2">
          <span className="code text-ink">{a.registrationNo}</span>, flown by {a.operatorName}
        </p>
        <Specs a={a} className="mt-4" />
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="text-[0.8125rem] text-ink-2">
            Based at <span className="code text-ink">{a.homeAirport.code}</span> {shortCity(a.homeAirport.city)}
          </p>
          <p className="shrink-0 text-right leading-tight">
            <span className="block text-[0.72rem] text-ink-3">Per flight hour</span>
            <span className="font-semiwide text-[1.05rem] font-[620]">{peso(a.hourlyRate)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}
