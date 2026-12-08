"use client";

import { useParams, useRouter } from "next/navigation";
import { AircraftVisual } from "@/components/aircraft-visual";
import { fareFromReservation, FareBreakdown } from "@/components/fare";
import { PaymentForm } from "@/components/payment-form";
import { RouteCodes } from "@/components/route";
import { useToast } from "@/components/toast";
import { ButtonLink, Container, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, Panel } from "@/components/ui";
import { countdown, dateTime } from "@/lib/format";
import { useApi, useNow } from "@/lib/hooks";
import type { Reservation, Wallet } from "@/lib/types";

export default function PayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const trip = useApi<Reservation>(`/api/reservations/${id}`);
  const wallet = useApi<Wallet>("/api/wallets/mine", { take: 1 });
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

  const holdLeft = r.holdExpiresAt ? new Date(r.holdExpiresAt).getTime() - now : 0;
  const expired = r.status === "PENDING" && holdLeft <= 0;

  return (
    <Container>
      <PageTitle title={`Pay for ${r.bookingRef}`} />
      <PageHeader
        back={{ href: `/trips/${r.id}`, label: `Booking ${r.bookingRef}` }}
        title="Pay for your flight"
        description={r.status === "PENDING" && !expired ? `The aircraft is held for you for another ${countdown(holdLeft)}.` : undefined}
      />

      {r.status !== "PENDING" ? (
        <Notice
          tone={r.status === "CANCELLED" ? "warn" : "ok"}
          title={r.status === "CANCELLED" ? "This booking was cancelled" : "This booking is already paid"}
          action={
            r.status === "CANCELLED" ? (
              <ButtonLink icon="search" href="/search" size="sm" variant="secondary">
                Search again
              </ButtonLink>
            ) : (
              <ButtonLink icon="ticket" href={`/trips/${r.id}/ticket`} size="sm">
                View e-ticket
              </ButtonLink>
            )
          }
        >
          {r.status === "CANCELLED" ? r.cancellationReason : "Your e-ticket is ready."}
        </Notice>
      ) : expired ? (
        <Notice tone="danger" title="The hold on this aircraft has ended" action={<ButtonLink icon="search" href="/search" size="sm" variant="secondary">Search again</ButtonLink>}>
          Holds last 30 minutes. The aircraft was released, so search again to book.
        </Notice>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Panel title="Payment">
            <PaymentForm
              purpose="RESERVATION"
              reservationId={r.id}
              amount={r.totalAmount}
              walletBalance={wallet.data?.balance}
              onPaid={(result) => {
                toast.show(`Paid. Booking ${r.bookingRef} is confirmed and your e-ticket is ready.`);
                void result;
                router.push(`/trips/${r.id}/ticket`);
              }}
            />
          </Panel>
          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <section className="glass overflow-hidden rounded-[28px]">
              <div className="p-2">
                <div className="relative aspect-[2.3/1] overflow-hidden rounded-[20px]">
                  <AircraftVisual aircraft={r.aircraft} fit="slice" bank={-4} zoom={0.86} sizes="(min-width: 1024px) 26rem, 100vw" className="absolute inset-0 h-full w-full" />
                </div>
              </div>
              <div className="px-5 pb-5 pt-3 sm:px-6">
                <h2 className="font-semiwide text-[0.98rem] font-[620]">Your trip</h2>
                <div className="mt-4">
                  <RouteCodes origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
                </div>
                <p className="mt-3 text-[0.8125rem] text-ink-2">
                  {dateTime(r.departAt)}. {r.aircraft.model}, {r.paxCount} {r.paxCount === 1 ? "passenger" : "passengers"}.
                </p>
                <FareBreakdown fare={fareFromReservation(r)} className="mt-4" totalLabel="To pay" />
              </div>
            </section>
          </aside>
        </div>
      )}
    </Container>
  );
}
