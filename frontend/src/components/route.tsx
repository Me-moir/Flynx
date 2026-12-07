import Link from "next/link";
import { dateTime, date, duration, peso, time } from "@/lib/format";
import { reservationStatus } from "@/lib/labels";
import type { AirportSummary, Reservation } from "@/lib/types";
import { Badge, cx } from "./ui";

function FlightLine({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 12" preserveAspectRatio="none" className={cx("h-3 w-full text-magenta", className)} aria-hidden>
      <line x1="2" y1="6" x2="118" y2="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      <circle cx="2" cy="6" r="2" fill="currentColor" />
      <circle cx="118" cy="6" r="2" fill="currentColor" />
    </svg>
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
      <span className={cx("font-wide font-black leading-none tracking-[0.02em]", codeSize)}>{origin.code}</span>
      <span className="flex flex-col items-center gap-0.5">
        <FlightLine />
        {roundTrip && <span className="text-[0.6875rem] text-ink-3">round trip</span>}
      </span>
      <span className={cx("font-wide font-black leading-none tracking-[0.02em]", codeSize)}>{destination.code}</span>
      <span className="mt-1 text-[0.8125rem] text-ink-2">
        {departAt && <span className="code tnum mr-1.5 text-ink">{time(departAt)}</span>}
        {origin.city}
      </span>
      <span />
      <span className="mt-1 text-right text-[0.8125rem] text-ink-2">
        {destination.city}
        {arrivalAt && <span className="code tnum ml-1.5 text-ink">{time(arrivalAt)}</span>}
      </span>
    </div>
  );
}

const stripEdge: Record<Reservation["status"], string> = {
  PENDING: "border-l-warn",
  CONFIRMED: "border-l-ok",
  CANCELLED: "border-l-danger/60",
  COMPLETED: "border-l-ink-3",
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
      className={cx(
        "group grid gap-x-8 gap-y-3 rounded-[var(--radius-panel)] border border-l-4 border-rule bg-surface px-5 py-4 transition-colors hover:border-rule-strong sm:grid-cols-[minmax(16rem,1.4fr)_1fr_auto]",
        stripEdge[r.status],
      )}
    >
      <div>
        <p className="mb-2 text-[0.8125rem] text-ink-3">{date(r.departAt)}</p>
        <RouteCodes origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
      </div>
      <div className="text-sm">
        <p className="font-bold">{r.aircraft.model}</p>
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
          <p className="font-semiwide text-lg font-bold tnum">{peso(r.totalAmount)}</p>
          <p className="text-[0.8125rem] text-ink-3">
            Ref <span className="code text-ink">{r.bookingRef}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
