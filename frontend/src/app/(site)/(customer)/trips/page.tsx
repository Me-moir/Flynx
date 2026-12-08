"use client";

import { useState } from "react";
import { FlightStrip } from "@/components/route";
import { ButtonLink, Container, EmptyState, ErrorBlock, LoadingBlock, PageHeader, PageTitle, Pager, Tabs } from "@/components/ui";
import { useApi } from "@/lib/hooks";
import type { Paged, Reservation } from "@/lib/types";

type Scope = "upcoming" | "past" | "cancelled";

const emptyCopy: Record<Scope, { title: string; body: string }> = {
  upcoming: { title: "No upcoming flights", body: "Search a route to see which aircraft are free and what the trip costs." },
  past: { title: "No past flights yet", body: "Flights you've taken appear here, with the points they earned." },
  cancelled: { title: "Nothing cancelled", body: "Cancelled bookings and their refunds appear here." },
};

export default function TripsPage() {
  const [scope, setScope] = useState<Scope>("upcoming");
  const [page, setPage] = useState(1);
  const trips = useApi<Paged<Reservation>>("/api/reservations/mine", { scope, page, pageSize: 10 });
  const data = trips.data;

  return (
    <Container>
      <PageTitle title="My trips" />
      <PageHeader title="My trips" actions={<ButtonLink icon="plane" href="/search">Plan a charter</ButtonLink>} />
      <Tabs
        label="Trips"
        value={scope}
        onChange={(s) => {
          setScope(s);
          setPage(1);
        }}
        tabs={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
          { value: "cancelled", label: "Cancelled" },
        ]}
      />
      <div className="mt-6 space-y-3">
        {trips.error ? (
          <ErrorBlock message={trips.error.message} onRetry={trips.reload} />
        ) : !data ? (
          <LoadingBlock lines={8} />
        ) : data.items.length === 0 ? (
          <EmptyState title={emptyCopy[scope].title} action={scope === "upcoming" ? <ButtonLink icon="search" href="/search">Find an aircraft</ButtonLink> : undefined}>
            {emptyCopy[scope].body}
          </EmptyState>
        ) : (
          <>
            {data.items.map((r) => (
              <FlightStrip key={r.id} reservation={r} href={`/trips/${r.id}`} />
            ))}
            <Pager page={data.page} pageSize={data.pageSize} total={data.totalCount} onPage={setPage} />
          </>
        )}
      </div>
    </Container>
  );
}
