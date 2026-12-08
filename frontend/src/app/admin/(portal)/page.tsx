"use client";

import Link from "next/link";
import { HorizontalBars, MonthlyColumns } from "@/components/charts";
import { Badge, ButtonLink, DataTable, EmptyState, ErrorBlock, Facts, LoadingBlock, Notice, PageHeader, PageTitle, Panel, StatStrip, type Column } from "@/components/ui";
import { dateTime, num, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { categoryLabel, paymentMethod, paymentPurpose, paymentStatus, reservationStatus } from "@/lib/labels";
import type { AdminDashboard, AircraftCategory, Payment, ReservationStatus, RouteReportRow } from "@/lib/types";

/** Bookings move through these states in this order; the chart keeps it. */
const lifecycle: ReservationStatus[] = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"];

const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

export default function AdminDashboardPage() {
  const dash = useApi<AdminDashboard>("/api/reports/dashboard");
  const d = dash.data;

  const attention = d
    ? [
        d.pendingOwnerVerifications > 0 && {
          text: `${plural(d.pendingOwnerVerifications, "operator is", "operators are")} waiting to be verified.`,
          href: "/admin/owners?status=PENDING",
          link: "Review operators",
        },
        d.pendingBookings > 0 && {
          text: `${plural(d.pendingBookings, "booking is", "bookings are")} on hold, waiting for payment.`,
          href: "/admin/reservations?status=PENDING",
          link: "See bookings",
        },
        d.failedPayments30d > 0 && {
          text: `${plural(d.failedPayments30d, "payment", "payments")} failed in the last 30 days.`,
          href: "/admin/payments?status=FAILED",
          link: "See payments",
        },
      ].filter((x): x is { text: string; href: string; link: string } => Boolean(x))
    : [];

  return (
    <>
      <PageTitle title="Admin dashboard" />
      <PageHeader
        title="Dashboard"
        description="Bookings, money and the fleet across FLYNX. Times are Philippine time."
        actions={
          <ButtonLink icon="chart" href="/admin/reports" variant="secondary">
            Open reports
          </ButtonLink>
        }
      />
      {dash.error ? (
        <ErrorBlock message={dash.error.message} onRetry={dash.reload} />
      ) : !d ? (
        <LoadingBlock lines={12} />
      ) : (
        <div className="space-y-8">
          {attention.length > 0 && (
            <Notice tone="warn" title={attention.length === 1 ? "One thing needs a look" : `${attention.length} things need a look`}>
              <ul className="space-y-0.5">
                {attention.map((a) => (
                  <li key={a.href}>
                    {a.text}{" "}
                    <Link href={a.href} className="font-semibold text-blue hover:underline">
                      {a.link}
                    </Link>
                  </li>
                ))}
              </ul>
            </Notice>
          )}

          <StatStrip
            items={[
              { label: "Booking revenue", value: peso(d.netRevenue), sub: d.refunds > 0 ? `After ${peso(d.refunds)} in refunds` : "No refunds so far" },
              { label: "FLYNX commission", value: peso(d.platformCommission), sub: "Our share of booking revenue" },
              { label: "Upcoming flights", value: num(d.upcomingFlights), sub: d.flightsInAir > 0 ? `${num(d.flightsInAir)} in the air now` : "None in the air now" },
              { label: "Flights flown", value: num(d.completedFlights), sub: `${plural(d.cancelledBookings, "booking", "bookings")} cancelled` },
              { label: "Fleet in use", value: `${d.utilizationPercent30d}%`, sub: `Last 30 days, ${plural(d.activeAircraft, "active aircraft", "active aircraft")}` },
              { label: "Customers", value: num(d.customers), sub: plural(d.owners, "operator", "operators") },
            ]}
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <MonthlyColumns
              title="Booking revenue by month"
              description="What customers paid for flights, after refunds, by the month they paid. Last 6 months."
              data={d.revenueByMonth}
              loading={dash.loading}
            />
            <div className="space-y-6">
              <Panel title="Bookings by status" description="Every booking made on FLYNX.">
                <HorizontalBars
                  rows={lifecycle.map((s) => {
                    const count = d.bookingsByStatus.find((b) => b.label === s)?.count ?? 0;
                    return { key: s, label: reservationStatus[s].label, value: count, display: num(count) };
                  })}
                />
              </Panel>
              <Panel title="Booking revenue by aircraft type">
                <HorizontalBars
                  emptyText="No paid bookings yet."
                  rows={d.revenueByCategory.map((c) => ({
                    key: c.label,
                    label: categoryLabel[c.label as AircraftCategory] ?? c.label,
                    value: c.value,
                    display: peso(c.value),
                    detail: plural(c.count, "payment", "payments"),
                  }))}
                />
              </Panel>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel
              title="Top routes"
              description="Confirmed and flown, departing within a year of today."
              actions={
                <ButtonLink icon="chart" href="/admin/reports?report=routes" size="sm" variant="secondary">
                  Route report
                </ButtonLink>
              }
              flush
            >
              <DataTable caption="Top routes" rows={d.topRoutes} columns={routeColumns} rowKey={(r) => r.route} empty="No flights booked yet." />
            </Panel>
            <Panel
              title="Next departures"
              actions={
                <ButtonLink icon="list" href="/admin/reservations" size="sm" variant="secondary">
                  All bookings
                </ButtonLink>
              }
              flush
            >
              {d.upcomingDepartures.length === 0 ? (
                <div className="p-5">
                  <EmptyState title="No upcoming flights">Confirmed bookings show up here until they depart.</EmptyState>
                </div>
              ) : (
                <ul className="divide-y divide-rule/70">
                  {d.upcomingDepartures.map((r) => (
                    <li key={r.id}>
                      <Link href={`/admin/reservations/${r.id}`} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-5 py-3 hover:bg-ink/4">
                        <span className="font-semibold">
                          <span className="code">{r.origin.code}</span> to <span className="code">{r.destination.code}</span>
                          {r.tripType === "ROUND_TRIP" && <span className="font-normal text-ink-3"> and back</span>}
                        </span>
                        <span className="code text-[0.8125rem] font-semibold">{r.bookingRef}</span>
                        <span className="text-[0.8125rem] text-ink-2">{dateTime(r.departAt)}</span>
                        <span className="text-right text-[0.8125rem] text-ink-3">
                          {r.aircraft.operatorName}, {r.paxCount} pax
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel
              title="Latest payments"
              actions={
                <ButtonLink icon="list" href="/admin/payments" size="sm" variant="secondary">
                  All payments
                </ButtonLink>
              }
              flush
            >
              <DataTable caption="Latest payments" rows={d.recentPayments} columns={paymentColumns} rowKey={(p) => p.id} empty="No payments yet." />
            </Panel>
            <Panel title="Other money in" description="Paid, after refunds.">
              <Facts
                items={[
                  ["Membership fees", <b key="m">{peso(d.subscriptionRevenue)}</b>],
                  ["Wallet top-ups", <b key="w">{peso(d.walletTopups)}</b>],
                ]}
              />
              <p className="mt-4 text-[0.8125rem] text-ink-3">
                Customers spend top-ups on bookings later, so top-ups aren&apos;t added to booking revenue.
              </p>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

const routeColumns: Column<RouteReportRow>[] = [
  {
    key: "route",
    header: "Route",
    cell: (r) => (
      <span className="font-semibold">
        <span className="code">{r.origin}</span> to <span className="code">{r.destination}</span>
      </span>
    ),
  },
  { key: "bookings", header: "Bookings", align: "right", cell: (r) => <span>{num(r.bookings)}</span> },
  { key: "pax", header: "Passengers", align: "right", cell: (r) => <span>{num(r.passengers)}</span> },
  { key: "load", header: "Seats filled", align: "right", cell: (r) => <span>{r.avgLoadFactorPercent}%</span> },
  { key: "revenue", header: "Revenue", align: "right", cell: (r) => <span className="font-semibold">{peso(r.revenue)}</span> },
];

const paymentColumns: Column<Payment>[] = [
  {
    key: "when",
    header: "When",
    cell: (p) => <span className="whitespace-nowrap text-ink-2">{dateTime(p.paidAt ?? p.createdAt)}</span>,
  },
  {
    key: "who",
    header: "Customer and purpose",
    cell: (p) => (
      <div>
        <p className="font-semibold">{p.customerName}</p>
        <p className="text-[0.8125rem] text-ink-3">
          {paymentPurpose[p.purpose]}
          {p.bookingRef && (
            <>
              {" "}
              <span className="code">{p.bookingRef}</span>
            </>
          )}
          , {paymentMethod[p.method]}
        </p>
      </div>
    ),
  },
  { key: "amount", header: "Amount", align: "right", cell: (p) => <span className="font-semibold">{peso(p.amount)}</span> },
  { key: "status", header: "Status", cell: (p) => <Badge tone={paymentStatus[p.status].tone}>{paymentStatus[p.status].label}</Badge> },
];
