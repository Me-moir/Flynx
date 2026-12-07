"use client";

import type { ReactNode } from "react";
import { PortalAuthLayout } from "@/components/portal/auth-layout";

export default function OwnerAuthLayout({ children }: { children: ReactNode }) {
  return (
    <PortalAuthLayout
      suffix="Operators"
      aside={
        <>
          <h2 className="font-semiwide text-lg font-extrabold leading-snug">Charter customers across the islands, booking your aircraft directly</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li>You set the hourly rate, the home base and the crew for each aircraft.</li>
            <li>A booking is confirmed only once the customer has paid in full. FLYNX keeps 10% of what customers pay.</li>
            <li>Your aircraft can be booked after FLYNX checks your operator licence.</li>
          </ul>
        </>
      }
    >
      {children}
    </PortalAuthLayout>
  );
}
