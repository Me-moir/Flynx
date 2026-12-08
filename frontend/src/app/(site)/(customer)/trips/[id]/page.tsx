"use client";

import { Clock } from "lucide-react";
import { useParams } from "next/navigation";
import { fareFromReservation, FareBreakdown } from "@/components/fare";
import { isTrackingWindow, LiveFlightPanel } from "@/components/live-map";
import { CancelReservationButton, EditDetailsButton } from "@/components/reservation-actions";
import { RouteCodes } from "@/components/route";
import { useToast } from "@/components/toast";
import { Badge, ButtonLink, Container, ErrorBlock, Facts, LoadingBlock, Notice, PageHeader, PageTitle, Panel } from "@/components/ui";
import { countdown, dateTime, duration, km, peso, plainDate } from "@/lib/format";
import { useApi, useNow } from "@/lib/hooks";
import { paymentMethod, paymentStatus, reservationStatus, tripType } from "@/lib/labels";
import type { Reservation } from "@/lib/types";

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const trip = useApi<Reservation>(`/api/reservations/${id}`);
  const toast = useToast();
  const now = useNow(1000);
  const r = trip.data;

  if (trip.error)
    return (
      <Container>
        <ErrorBlock message={trip.error.message} onRetry={trip.reload} />
      </Container>
    );
  if (!r)
    return (
      <Container>
        <LoadingBlock lines={10} />
      </Container>
    );

  const status = reservationStatus[r.status];
  const lastArrival = r.returnArrivalAt ?? r.arrivalAt;
  const live = (r.status === "CONFIRMED" || r.status === "COMPLETED") && isTrackingWindow(r.departAt, lastArrival, now);
  const holdLeft = r.holdExpiresAt ? new Date(r.holdExpiresAt).getTime() - now : 0;

  return (
    <Container>
      <PageTitle title={`Trip ${r.bookingRef}`} />
      <PageHeader
        back={{ href: "/trips", label: "My trips" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Booking <span className="code">{r.bookingRef}</span>
            <Badge tone={status.tone}>{status.label}</Badge>
          </span>
        }
        description={`Booked ${dateTime(r.createdAt)}.`}
        actions={
          <>
            {r.canPay && <ButtonLink icon="card" href={`/trips/${r.id}/pay`}>Pay {peso(r.totalAmount)}</ButtonLink>}
            {(r.status === "CONFIRMED" || r.status === "COMPLETED") && <ButtonLink icon="ticket" href={`/trips/${r.id}/ticket`}>View e-ticket</ButtonLink>}
            {r.canEditDetails && (
              <EditDetailsButton
                reservation={r}
                onSaved={(u) => {
                  trip.setData(u);
                  toast.show("Passenger details saved.");
                }}
              />
            )}
            {r.canCancel && (
              <CancelReservationButton
                reservation={r}
                onCancelled={(u) => {
                  trip.setData(u);
                  toast.show(u.amountRefunded > 0 ? `Booking cancelled. ${peso(u.amountRefunded)} is on its way back to you.` : "Booking cancelled.");
                }}
              />
            )}
          </>
        }
      />

      {r.status === "PENDING" && r.holdExpiresAt && (
        <Notice
          tone={holdLeft > 0 ? "warn" : "danger"}
          className="mb-8"
          title={holdLeft > 0 ? `Pay within ${countdown(holdLeft)} to keep this aircraft` : "The hold on this aircraft has ended"}
          action={holdLeft > 0 ? <ButtonLink icon="card" href={`/trips/${r.id}/pay`} size="sm">Pay now</ButtonLink> : <ButtonLink icon="search" href="/search" size="sm" variant="secondary">Search again</ButtonLink>}
        >
          {holdLeft > 0
            ? "The aircraft is held for you until then. After that, it's released and the booking is cancelled."
            : "It was released to other customers. Search again to book another time."}
        </Notice>
      )}
      {r.status === "CANCELLED" && (
        <Notice tone="info" className="mb-8" title={`Cancelled ${dateTime(r.cancelledAt)}`}>
          {r.cancellationReason}
          {r.amountRefunded > 0 && ` ${peso(r.amountRefunded)} was refunded to your original payment method.`}
        </Notice>
      )}
      {r.status === "COMPLETED" && r.pointsEarned > 0 && (
        <Notice tone="ok" className="mb-8" title={`You earned ${r.pointsEarned.toLocaleString("en-PH")} points on this flight`}>
          Use them on your next booking.
        </Notice>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-8">
          <div className="glass rounded-panel px-6 py-6">
            <RouteCodes size="lg" origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
            <Facts
              className="mt-6"
              items={[
                ["Departure", dateTime(r.departAt)],
                ["Arrival", `${dateTime(r.arrivalAt)} (estimated)`],
                ...(r.returnAt ? ([["Return", `${dateTime(r.returnAt)}, landing about ${dateTime(r.returnArrivalAt)}`]] as [string, string][]) : []),
                ["Trip", `${tripType[r.tripType]}, ${duration(r.estFlightMinutes)} each way, ${km(r.distanceKm)}`],
                ["Aircraft", `${r.aircraft.model}, ${r.aircraft.registrationNo}`],
                ["Operator", r.aircraft.operatorName],
              ]}
            />
          </div>

          {(r.status === "CONFIRMED" || r.status === "COMPLETED") && (
            <LiveFlightPanel reservationId={r.id} live={live} origin={r.origin} destination={r.destination} />
          )}

          <Panel title="Passengers" flush>
            <ol className="divide-y divide-rule/70">
              {r.passengers.map((p, i) => (
                <li key={p.id} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[2rem_1fr_auto]">
                  <span className="font-semibold text-ink-3">{i + 1}</span>
                  <span>
                    <span className="font-semibold">{p.fullName}</span>
                    {p.isLead && <span className="ml-2 text-ink-3">lead passenger</span>}
                  </span>
                  <span className="text-ink-3">
                    {[p.nationality, p.birthDate && `born ${plainDate(p.birthDate)}`, p.idDocumentNo && `ID ${p.idDocumentNo}`].filter(Boolean).join(", ")}
                  </span>
                </li>
              ))}
            </ol>
            {r.specialRequests && (
              <div className="border-t border-rule px-5 py-3 text-sm">
                <span className="text-ink-3">Special requests: </span>
                {r.specialRequests}
              </div>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Fare">
            <FareBreakdown fare={fareFromReservation(r)} />
            {r.amountPaid > 0 && (
              <p className="mt-3 text-[0.8125rem] text-ink-2">
                Paid {peso(r.amountPaid)}
                {r.amountRefunded > 0 && `, refunded ${peso(r.amountRefunded)}`}.
              </p>
            )}
          </Panel>
          <Panel title="Payments" flush>
            {r.payments.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-3">No payments yet.</p>
            ) : (
              <ul className="divide-y divide-rule/70 text-sm">
                {r.payments.map((p) => (
                  <li key={p.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">{peso(p.amount)}</span>
                      <Badge tone={paymentStatus[p.status].tone}>{paymentStatus[p.status].label}</Badge>
                    </div>
                    <p className="text-ink-2">{p.methodDetail ?? paymentMethod[p.method]}</p>
                    <p className="text-[0.75rem] text-ink-3">
                      {dateTime(p.createdAt)}
                      {p.gatewayRef && `, ref ${p.gatewayRef}`}
                    </p>
                    {p.failureReason && <p className="text-[0.75rem] text-danger">{p.failureReason}</p>}
                    {p.refundAmount ? <p className="text-[0.75rem] text-ink-3">Refunded {peso(p.refundAmount)} {p.refundedAt && `on ${dateTime(p.refundedAt)}`}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {r.status === "CONFIRMED" && !r.canCancel && (
            <p className="flex items-start gap-2 text-[0.8125rem] text-ink-3">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
              Departure is less than 24 hours away, so this booking can&apos;t be cancelled online. Contact {r.aircraft.operatorName}.
            </p>
          )}
        </aside>
      </div>
    </Container>
  );
}
