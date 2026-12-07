"use client";

import { Suspense } from "react";
import { CrewManager } from "@/components/portal/crew-manager";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function OwnerCrewPage() {
  return (
    <>
      <PageTitle title="Crew" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <CrewManager />
      </Suspense>
    </>
  );
}
