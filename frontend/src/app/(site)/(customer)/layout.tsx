"use client";

import { RoleGate } from "@/components/role-gate";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <RoleGate role="CUSTOMER">{children}</RoleGate>;
}
