"use client";

import { Suspense } from "react";
import { CrewManager } from "@/components/portal/crew-manager";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function AdminCrewPage() {
  return (
    <>
      <PageTitle title="Crew" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <CrewManager admin />
      </Suspense>
    </>
  );
}
