"use client";

import Link from "next/link";
import { isTrackingWindow } from "@/components/live-map";
import { FlightStrip, RouteCodes } from "@/components/route";
import { Badge, ButtonLink, Container, EmptyState, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, StatStrip } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { countdown, date, dateTime, fromNow, num, peso } from "@/lib/format";
import { useApi, useNow } from "@/lib/hooks";
import { reservationStatus } from "@/lib/labels";
import type { MySubscription, Paged, Reservation, RewardSummary, Wallet } from "@/lib/types";

export default function AccountPage() {
  const { profile } = useAuth();
  const upcoming = useApi<Paged<Reservation>>("/api/reservations/mine", { scope: "upcoming", pageSize: 6 });
  const past = useApi<Paged<Reservation>>("/api/reservations/mine", { scope: "past", pageSize: 1 });
  const wallet = useApi<Wallet>("/api/wallets/mine", { take: 1 });
  const rewards = useApi<RewardSummary>("/api/rewards/mine");
  const membership = useApi<MySubscription>("/api/subscription-tiers/mine");
  const now = useNow(30_000);

  const trips = upcoming.data?.items ?? [];
  const unpaid = trips.filter((r) => r.status === "PENDING");
  const next = trips.find((r) => r.status === "CONFIRMED");
  const others = trips.filter((r) => r !== next && r.status !== "PENDING");
  const tier = membership.data?.currentTier;

  return (
    <Container>
      <PageTitle title="Your account" />
      <PageHeader
        title={profile ? `Welcome back, ${profile.firstName}` : "Your account"}
        description={
          !next
            ? undefined
            : new Date(next.departAt).getTime() <= now
              ? `Your trip to ${next.destination.city} is under way.`
              : `Your next flight leaves ${fromNow(next.departAt, now)}.`
        }
        actions={<ButtonLink icon="plane" href="/search">Plan a charter</ButtonLink>}
      />

      <StatStrip
        className="mb-10"
        items={[
          {
            label: "Wallet balance",
            value: wallet.data ? peso(wallet.data.balance) : "…",
            sub: (
              <Link href="/wallet" className="font-semibold text-blue hover:underline">
                Top up
              </Link>
            ),
          },
          {
            label: "Points",
            value: rewards.data ? num(rewards.data.balance) : "…",
            sub: rewards.data ? `Worth ${peso(rewards.data.pesoValue)} off a flight` : undefined,
          },
          {
            label: "Membership",
            value: tier?.name ?? "…",
            sub: tier
              ? tier.discountPercent > 0
                ? `${tier.discountPercent}% off fares${membership.data?.expiresAt ? `, renews by ${date(membership.data.expiresAt)}` : ""}`
                : "Pay as you fly"
              : undefined,
          },
          {
            label: "Flights flown",
            value: past.data ? num(past.data.totalCount) : "…",
            sub: rewards.data ? `${num(rewards.data.lifetimeEarned)} points earned so far` : undefined,
          },
        ]}
      />

      {upcoming.error ? (
        <ErrorBlock message={upcoming.error.message} onRetry={upcoming.reload} />
      ) : !upcoming.data ? (
        <LoadingBlock lines={6} />
      ) : (
        <div className="space-y-10">
          {unpaid.length > 0 && (
            <section aria-labelledby="unpaid-heading" className="space-y-3">
              <h2 id="unpaid-heading" className="text-base font-semibold">
                Waiting for payment
              </h2>
              {unpaid.map((r) => {
                const left = r.holdExpiresAt ? new Date(r.holdExpiresAt).getTime() - now : 0;
                return (
                  <Notice
                    key={r.id}
                    tone={left > 0 ? "warn" : "danger"}
                    title={`${r.origin.code} to ${r.destination.code}, ${dateTime(r.departAt)}`}
                    action={left > 0 ? <ButtonLink icon="card" href={`/trips/${r.id}/pay`} size="sm">Pay {peso(r.totalAmount)}</ButtonLink> : undefined}
                  >
                    {left > 0
                      ? `Booking ${r.bookingRef} is held for ${countdown(left)} more. Pay before then to keep the aircraft.`
                      : `The hold on booking ${r.bookingRef} has ended and the aircraft was released.`}
                  </Notice>
                );
              })}
            </section>
          )}

          <section aria-labelledby="next-heading">
            <h2 id="next-heading" className="mb-3 text-base font-semibold">
              Next flight
            </h2>
            {next ? (
              <NextFlight r={next} now={now} />
            ) : (
              <EmptyState title="No flights booked" action={<ButtonLink icon="search" href="/search">Find an aircraft</ButtonLink>}>
                Pick a route and a date to see which jets and helicopters are free, with the full fare before you book.
              </EmptyState>
            )}
          </section>

          {others.length > 0 && (
            <section aria-labelledby="later-heading" className="space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="later-heading" className="text-base font-semibold">
                  Also booked
                </h2>
                <Link href="/trips" className="text-sm font-semibold text-blue hover:underline">
                  All trips
                </Link>
              </div>
              {others.map((r) => (
                <FlightStrip key={r.id} reservation={r} href={`/trips/${r.id}`} />
              ))}
            </section>
          )}
        </div>
      )}
    </Container>
  );
}

/** The next confirmed flight, set like the top half of a boarding pass. */
function NextFlight({ r, now }: { r: Reservation; now: number }) {
  const status = reservationStatus[r.status];
  const live = isTrackingWindow(r.departAt, r.returnArrivalAt ?? r.arrivalAt, now);
  return (
    <div className="grid gap-6 glass rounded-[26px] px-6 py-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-center">
      <div>
        <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
          {date(r.departAt)}
          <Badge tone={live ? "accent" : status.tone}>{live ? "Tracking live" : status.label}</Badge>
        </p>
        <RouteCodes size="lg" origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
      </div>
      <div className="flex flex-col gap-4 md:border-l md:border-rule md:pl-6">
        <p className="text-sm text-ink-2">
          <span className="font-semibold text-ink">{r.aircraft.model}</span>, <span className="code">{r.aircraft.registrationNo}</span>, flown by {r.aircraft.operatorName}.{" "}
          {r.paxCount} {r.paxCount === 1 ? "passenger" : "passengers"}. Booking <span className="code text-ink">{r.bookingRef}</span>.
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink icon="eye" href={`/trips/${r.id}`} size="sm">
            {live ? "Track the flight" : "View trip"}
          </ButtonLink>
          <ButtonLink icon="ticket" href={`/trips/${r.id}/ticket`} size="sm" variant="secondary">
            E-ticket
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
