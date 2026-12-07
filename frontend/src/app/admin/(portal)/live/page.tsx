"use client";

import { LiveManager } from "@/components/portal/live-manager";
import { PageTitle } from "@/components/ui";

export default function AdminLivePage() {
  return (
    <>
      <PageTitle title="Live flights" />
      <LiveManager admin bookingsPath="/admin/reservations" />
    </>
  );
}
