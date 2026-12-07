"use client";

import { Suspense } from "react";
import { ReservationsTable } from "@/components/portal/reservations-table";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function OwnerReservationsPage() {
  return (
    <>
      <PageTitle title="Bookings" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <ReservationsTable basePath="/owner/reservations" />
      </Suspense>
    </>
  );
}
