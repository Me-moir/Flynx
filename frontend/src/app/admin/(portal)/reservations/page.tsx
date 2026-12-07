"use client";

import { Suspense } from "react";
import { ReservationsTable } from "@/components/portal/reservations-table";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function AdminReservationsPage() {
  return (
    <>
      <PageTitle title="Bookings" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <ReservationsTable admin basePath="/admin/reservations" />
      </Suspense>
    </>
  );
}
