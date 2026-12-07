import { Plane } from "lucide-react";
import Link from "next/link";
import { dateTime, date, duration, peso, time } from "@/lib/format";
import { reservationStatus } from "@/lib/labels";
import type { AirportSummary, Reservation } from "@/lib/types";
import { Badge, cx } from "./ui";

function FlightLine({ className }: { className?: string }) {
  return (
    <span className={cx("flex w-full items-center text-accent", className)} aria-hidden>
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      <span className="h-0 flex-1 border-t border-dashed border-current opacity-60" />
      <Plane className="mx-1 size-3.5 shrink-0 rotate-45 fill-current" strokeWidth={1.5} />
      <span className="h-0 flex-1 border-t border-dashed border-current opacity-60" />
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
    </span>
  );
}

/** "MNL ----- MPH" with the cities underneath: the way a boarding pass shows a route. */
export function RouteCodes({
  origin,
  destination,
  departAt,
  arrivalAt,
  size = "md",
  roundTrip,
}: {
  origin: Pick<AirportSummary, "code" | "city">;
  destination: Pick<AirportSummary, "code" | "city">;
  departAt?: string;
  arrivalAt?: string;
  size?: "sm" | "md" | "lg";
  roundTrip?: boolean;
}) {
  const codeSize = size === "lg" ? "text-[2.5rem]" : size === "sm" ? "text-lg" : "text-[1.6rem]";
  return (
    <div className="grid grid-cols-[auto_minmax(3rem,1fr)_auto] items-center gap-x-3">
      <span className={cx("font-wide font-[380] leading-none tracking-[0.03em]", codeSize)}>{origin.code}</span>
      <span className="flex flex-col items-center gap-0.5">
        <FlightLine />
        {roundTrip && <span className="text-[0.6875rem] text-ink-3">round trip</span>}
      </span>
      <span className={cx("font-wide font-[380] leading-none tracking-[0.03em]", codeSize)}>{destination.code}</span>
      <span className="mt-1 text-[0.8125rem] text-ink-2">
        {departAt && <span className="code mr-1.5 text-ink">{time(departAt)}</span>}
        {origin.city}
      </span>
      <span />
      <span className="mt-1 text-right text-[0.8125rem] text-ink-2">
        {destination.city}
        {arrivalAt && <span className="code ml-1.5 text-ink">{time(arrivalAt)}</span>}
      </span>
    </div>
  );
}

const stripEdge: Record<Reservation["status"], string> = {
  PENDING: "bg-warn",
  CONFIRMED: "bg-ok",
  CANCELLED: "bg-danger/60",
  COMPLETED: "bg-ink-3",
};

/**
 * A booking shown as a flight progress strip (the paper strips air traffic controllers use),
 * with the status colour on its leading edge.
 */
export function FlightStrip({ reservation: r, href }: { reservation: Reservation; href: string }) {
  const status = reservationStatus[r.status];
  return (
    <Link
      href={href}
      className="glass group relative grid gap-x-8 gap-y-3 overflow-hidden rounded-[24px] py-5 pl-7 pr-5 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-rule-strong sm:grid-cols-[minmax(16rem,1.4fr)_1fr_auto]"
    >
      <span className={cx("absolute inset-y-5 left-0 w-1 rounded-r-full", stripEdge[r.status])} aria-hidden />
      <div>
        <p className="mb-2 text-[0.8125rem] text-ink-3">{date(r.departAt)}</p>
        <RouteCodes origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
      </div>
      <div className="text-sm">
        <p className="font-semibold">{r.aircraft.model}</p>
        <p className="text-ink-2">
          <span className="code">{r.aircraft.registrationNo}</span>, {r.aircraft.operatorName}
        </p>
        <p className="mt-1 text-ink-3">
          {r.paxCount} {r.paxCount === 1 ? "passenger" : "passengers"}, {duration(r.estFlightMinutes)} each way
        </p>
        {r.tripType === "ROUND_TRIP" && r.returnAt && <p className="text-ink-3">Return {dateTime(r.returnAt)}</p>}
      </div>
      <div className="flex flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-start">
        <Badge tone={status.tone}>{status.label}</Badge>
        <div className="sm:text-right">
          <p className="font-semiwide text-lg font-semibold">{peso(r.totalAmount)}</p>
          <p className="text-[0.8125rem] text-ink-3">
            Ref <span className="code text-ink">{r.bookingRef}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
