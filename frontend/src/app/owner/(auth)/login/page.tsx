"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth-forms";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function OwnerLoginPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <OwnerLogin />
    </Suspense>
  );
}

function OwnerLogin() {
  const next = useSearchParams().get("next");
  return (
    <>
      <PageTitle title="Operator sign-in" />
      <h1 className="display-m sm:text-[2rem]">Sign in to manage your fleet</h1>
      <p className="mt-2 text-ink-2">Aircraft, crew, bookings and live flights for aircraft owners and operators.</p>
      <div className="mt-8">
        <SignInForm portal="OWNER" next={next} registerHref="/owner/register" />
      </div>
    </>
  );
}
