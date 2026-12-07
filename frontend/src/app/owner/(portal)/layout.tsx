"use client";

import { CalendarRange, IdCard, LayoutDashboard, Plane, Radar, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PortalShell, type NavGroup } from "@/components/portal/shell";
import { RoleGate } from "@/components/role-gate";
import { useAuth } from "@/lib/auth";

const nav: NavGroup[] = [
  {
    items: [
      { href: "/owner", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/owner/aircraft", label: "Aircraft", icon: Plane },
      { href: "/owner/crew", label: "Crew", icon: IdCard },
      { href: "/owner/reservations", label: "Bookings", icon: CalendarRange },
      { href: "/owner/live", label: "Live flights", icon: Radar },
    ],
  },
  { label: "Account", items: [{ href: "/owner/profile", label: "Operator profile", icon: UserRound }] },
];

export default function OwnerPortalLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="OWNER">
      <PortalShell role="OWNER" title="Operator" nav={nav} banner={<VerificationBanner />}>
        {children}
      </PortalShell>
    </RoleGate>
  );
}

/** Until FLYNX verifies the operator, none of their aircraft can be booked (FR-35, BR-10). */
function VerificationBanner() {
  const { profile } = useAuth();
  const status = profile?.owner?.verificationStatus;
  if (!status || status === "VERIFIED") return null;
  const text =
    status === "PENDING"
      ? "FLYNX is checking your operator licence. Customers can book your aircraft once you're verified."
      : `Your operator account is ${status.toLowerCase()}, so customers can't book your aircraft.${profile?.owner?.verificationNotes ? ` ${profile.owner.verificationNotes}` : ""}`;
  return (
    <div className={`no-print border-b px-5 py-2.5 text-sm sm:px-8 lg:px-10 ${status === "PENDING" ? "border-warn/30 bg-warn-tint" : "border-danger/30 bg-danger-tint"}`}>
      {text}{" "}
      <Link href="/owner/profile" className="font-bold text-blue hover:underline">
        Check your details
      </Link>
    </div>
  );
}
