"use client";

import { Radio } from "lucide-react";
import { time } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { flightStatus } from "@/lib/labels";
import type { AirportSummary, LiveStatus } from "@/lib/types";
import { ChartMap, airportPoint } from "./chart-map";
import { Badge, cx } from "./ui";

/** True from two hours before departure until two hours after the last landing. */
export function isTrackingWindow(departAt: string, lastArrival: string, now = Date.now()) {
  return now >= new Date(departAt).getTime() - 2 * 3600_000 && now <= new Date(lastArrival).getTime() + 2 * 3600_000;
}

/**
 * Live position of a booked flight (FR-11, FR-33), refreshed every 15 seconds.
 * Positions come from the flight simulator, or from the operator when they post a manual update.
 */
export function LiveFlightPanel({ reservationId, live, origin, destination }: { reservationId: string; live: boolean; origin: AirportSummary; destination: AirportSummary }) {
  const status = useApi<LiveStatus>(live ? `/api/live-flights/reservation/${reservationId}` : null, undefined, { refreshMs: live ? 15000 : undefined });
  const s = status.data;
  const legOrigin = s?.legOrigin ?? origin;
  const legDest = s?.legDestination ?? destination;
  const flying = s && (s.flightStatus === "IN_FLIGHT" || s.flightStatus === "DELAYED") && s.latitude != null && s.longitude != null;
  const track = s?.track.map((p) => [p.lng, p.lat] as [number, number]);
  const planned = s?.plannedRoute.map((p) => [p.lng, p.lat] as [number, number]);
  // The dashed line runs from the aircraft to the destination.
  const remaining: [number, number][] | undefined =
    flying && s ? [[s.longitude!, s.latitude!], [Number(legDest.longitude), Number(legDest.latitude)]] : undefined;

  return (
    <figure className="overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface">
      <ChartMap
        airports={[airportPoint(legOrigin, { emphasis: true }), airportPoint(legDest, { emphasis: true })]}
        routes={flying ? [] : [{ id: "leg", from: [Number(legOrigin.longitude), Number(legOrigin.latitude)], to: [Number(legDest.longitude), Number(legDest.latitude)] }]}
        track={flying ? track : undefined}
        remaining={flying ? remaining : undefined}
        plane={flying && s ? { lng: s.longitude!, lat: s.latitude!, heading: s.headingDeg } : null}
        fit={planned?.length ? planned : undefined}
        width={900}
        height={520}
        className="block h-auto w-full"
        label={`Map of the flight from ${legOrigin.city} to ${legDest.city}${flying ? ", showing the aircraft's current position" : ""}`}
      />
      <figcaption className="grid gap-3 border-t border-rule px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
        {s ? (
          <>
            <div>
              <p className="flex items-center gap-2 font-bold">
                {live && (
                  <span className="relative flex size-2.5" aria-hidden>
                    <span className={cx("absolute inline-flex size-full rounded-full opacity-60", flying && "animate-ping bg-magenta")} />
                    <span className={cx("relative inline-flex size-2.5 rounded-full", flying ? "bg-magenta" : "bg-ink-3")} />
                  </span>
                )}
                {s.message}
              </p>
              <p className="mt-0.5 text-[0.8125rem] text-ink-3">
                {s.leg === 2 ? "Return leg. " : ""}Departs {time(s.legDepartAt)}, lands about {time(s.legArrivalAt)}. Updated {time(s.updatedAt)}
                {s.source === "MANUAL" ? " by the operator" : ""}.
              </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm sm:justify-end">
              <Badge tone={flightStatus[s.flightStatus].tone}>{flightStatus[s.flightStatus].label}</Badge>
              {s.altitudeFt != null && s.altitudeFt > 0 && <span className="tnum">{s.altitudeFt.toLocaleString("en-PH")} ft</span>}
              {s.groundSpeedKts != null && s.groundSpeedKts > 0 && <span className="tnum">{s.groundSpeedKts} kt</span>}
              {flying && <span className="tnum">{Math.round(s.progressPercent)}% there</span>}
            </div>
          </>
        ) : live && status.error ? (
          <p className="text-sm text-danger">{status.error.message}</p>
        ) : live ? (
          <p className="flex items-center gap-2 text-sm text-ink-3">
            <Radio className="size-4" aria-hidden /> Connecting to live tracking…
          </p>
        ) : (
          <p className="text-sm text-ink-3">Live tracking starts here two hours before departure.</p>
        )}
      </figcaption>
    </figure>
  );
}
