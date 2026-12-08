"use client";

import Link from "next/link";
import { MonthlyColumns } from "@/components/charts";
import { Badge, ButtonLink, EmptyState, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, Panel, StatStrip } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { dateTime, num, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { OwnerDashboard } from "@/lib/types";

export default function OwnerOverviewPage() {
  const { profile } = useAuth();
  const dash = useApi<OwnerDashboard>("/api/owners/me/dashboard");
  const d = dash.data;
  // The verification banner in the layout already covers the account-level alerts.
  const alerts = (d?.alerts ?? []).filter((a) => !a.startsWith("Your operator account"));

  return (
    <>
      <PageTitle title="Operator overview" />
      <PageHeader
        title={profile?.owner?.companyName ?? profile?.fullName ?? "Overview"}
        description="Your fleet, your next departures and what you've earned on FLYNX."
        actions={<ButtonLink icon="plus" href="/owner/aircraft/new">Add aircraft</ButtonLink>}
      />
      {dash.error ? (
        <ErrorBlock message={dash.error.message} onRetry={dash.reload} />
      ) : !d ? (
        <LoadingBlock lines={10} />
      ) : (
        <div className="space-y-8">
          {alerts.length > 0 && (
            <Notice tone="warn" title={alerts.length === 1 ? "One thing needs your attention" : `${alerts.length} things need your attention`}>
              <ul className="list-disc space-y-0.5 pl-4">
                {alerts.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Notice>
          )}

          <StatStrip
            items={[
              { label: "Open for booking", value: `${d.bookableAircraft} of ${d.aircraftCount}`, sub: d.aircraftCount === 1 ? "aircraft" : "aircraft in your fleet" },
              { label: "Upcoming flights", value: num(d.upcomingFlights), sub: "Confirmed and paid" },
              { label: "Flights flown", value: num(d.completedFlights) },
              {
                label: "Your earnings",
                value: peso(d.netEarnings),
                sub: `${peso(d.grossEarnings)} paid, less ${d.commissionPercent}% commission`,
              },
            ]}
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <MonthlyColumns
              title="Earnings by month"
              description={`What customers paid for your flights, after refunds and FLYNX's ${d.commissionPercent}% commission. Last 6 months, Philippine time.`}
              data={d.earningsByMonth}
              loading={dash.loading}
            />
            <Panel
              title="Next departures"
              actions={
                <ButtonLink icon="list" href="/owner/reservations" size="sm" variant="secondary">
                  All bookings
                </ButtonLink>
              }
              flush
            >
              {d.upcoming.length === 0 ? (
                <div className="p-5">
                  <EmptyState title="No upcoming flights">Confirmed bookings on your aircraft show up here.</EmptyState>
                </div>
              ) : (
                <ul className="divide-y divide-rule/70">
                  {d.upcoming.map((r) => (
                    <li key={r.id}>
                      <Link href={`/owner/reservations/${r.id}`} className="grid grid-cols-[1fr_auto] gap-x-4 px-5 py-3 hover:bg-ink/4">
                        <span className="font-semibold">
                          <span className="code">{r.origin.code}</span> to <span className="code">{r.destination.code}</span>
                          {r.tripType === "ROUND_TRIP" && <span className="font-normal text-ink-3"> and back</span>}
                        </span>
                        <Badge tone="ok">Confirmed</Badge>
                        <span className="text-[0.8125rem] text-ink-2">{dateTime(r.departAt)}</span>
                        <span className="text-right text-[0.8125rem] text-ink-3">
                          <span className="code">{r.aircraft.registrationNo}</span>, {r.paxCount} pax
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
