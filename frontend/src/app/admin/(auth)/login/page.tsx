"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth-forms";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminLogin />
    </Suspense>
  );
}

function AdminLogin() {
  const next = useSearchParams().get("next");
  return (
    <>
      <PageTitle title="Staff sign-in" />
      <h1 className="font-semiwide text-[1.85rem] font-extrabold leading-tight">Sign in to FLYNX admin</h1>
      <p className="mt-2 text-ink-2">Bookings, payments, operators and reports for the FLYNX team.</p>
      <div className="mt-8">
        <SignInForm portal="ADMIN" next={next} />
      </div>
    </>
  );
}
