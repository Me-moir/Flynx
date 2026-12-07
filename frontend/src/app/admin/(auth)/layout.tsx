"use client";

import type { ReactNode } from "react";
import { PortalAuthLayout } from "@/components/portal/auth-layout";

export default function AdminAuthLayout({ children }: { children: ReactNode }) {
  return (
    <PortalAuthLayout
      suffix="Admin"
      aside={
        <>
          <h2 className="font-semiwide text-lg font-extrabold leading-snug">For FLYNX staff</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li>There&apos;s no sign-up here. Another administrator adds your account, and it&apos;s linked the first time you sign in with that email.</li>
            <li>From here you verify operators, look after bookings and payments, and run the reports.</li>
            <li>Every change you make is written to the audit log.</li>
          </ul>
        </>
      }
    >
      {children}
    </PortalAuthLayout>
  );
}
