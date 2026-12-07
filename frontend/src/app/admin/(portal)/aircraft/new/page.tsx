"use client";

import { AircraftForm } from "@/components/portal/aircraft-form";
import { PageHeader, PageTitle, Panel } from "@/components/ui";

export default function AdminNewAircraftPage() {
  return (
    <>
      <PageTitle title="Add aircraft" />
      <PageHeader
        back={{ href: "/admin/aircraft", label: "Aircraft" }}
        title="Add an aircraft"
        description="Choose the operator it belongs to. Customers can book it once it's active, its operator is verified and it has a pilot with a valid licence."
      />
      <Panel className="max-w-4xl">
        <AircraftForm admin basePath="/admin/aircraft" />
      </Panel>
    </>
  );
}
