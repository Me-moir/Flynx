"use client";

import { LiveManager } from "@/components/portal/live-manager";
import { PageTitle } from "@/components/ui";

export default function OwnerLivePage() {
  return (
    <>
      <PageTitle title="Live flights" />
      <LiveManager bookingsPath="/owner/reservations" />
    </>
  );
}
