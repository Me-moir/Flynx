"use client";

import {
  Building,
  CalendarRange,
  ChartColumn,
  Coins,
  CreditCard,
  Crown,
  Gift,
  IdCard,
  LayoutDashboard,
  MapPin,
  Plane,
  Radar,
  ScrollText,
  Users,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { PortalShell, type NavGroup } from "@/components/portal/shell";
import { RoleGate } from "@/components/role-gate";

const nav: NavGroup[] = [
  { items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    label: "Operations",
    items: [
      { href: "/admin/reservations", label: "Bookings", icon: CalendarRange },
      { href: "/admin/live", label: "Live flights", icon: Radar },
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
    ],
  },
  {
    label: "Fleet",
    items: [
      { href: "/admin/aircraft", label: "Aircraft", icon: Plane },
      { href: "/admin/crew", label: "Crew", icon: IdCard },
      { href: "/admin/airports", label: "Airports", icon: MapPin },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/users", label: "Customers and staff", icon: Users },
      { href: "/admin/owners", label: "Operators", icon: Building },
    ],
  },
  {
    label: "Money and loyalty",
    items: [
      { href: "/admin/wallets", label: "Wallets", icon: Wallet },
      { href: "/admin/tiers", label: "Membership tiers", icon: Crown },
      { href: "/admin/reward-rules", label: "Points rules", icon: Gift },
      { href: "/admin/rewards", label: "Points ledger", icon: Coins },
    ],
  },
  {
    label: "Insight",
    items: [
      { href: "/admin/reports", label: "Reports", icon: ChartColumn },
      { href: "/admin/audit-logs", label: "Audit log", icon: ScrollText },
    ],
  },
];

export default function AdminPortalLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="ADMIN">
      <PortalShell role="ADMIN" title="Admin" nav={nav}>
        {children}
      </PortalShell>
    </RoleGate>
  );
}
