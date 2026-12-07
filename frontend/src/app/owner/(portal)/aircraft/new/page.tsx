"use client";

import { AircraftForm } from "@/components/portal/aircraft-form";
import { PageHeader, PageTitle, Panel } from "@/components/ui";

export default function OwnerNewAircraftPage() {
  return (
    <>
      <PageTitle title="Add aircraft" />
      <PageHeader
        back={{ href: "/owner/aircraft", label: "Aircraft" }}
        title="Add an aircraft"
        description="Customers can book it once it's active and has a pilot with a valid licence."
      />
      <Panel className="max-w-4xl">
        <AircraftForm basePath="/owner/aircraft" />
      </Panel>
    </>
  );
}
