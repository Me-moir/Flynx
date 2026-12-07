"use client";

import { Suspense } from "react";
import { AircraftTable } from "@/components/portal/aircraft-table";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function OwnerAircraftPage() {
  return (
    <>
      <PageTitle title="Aircraft" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <AircraftTable basePath="/owner/aircraft" />
      </Suspense>
    </>
  );
}
