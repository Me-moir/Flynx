"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, SignInForm } from "@/components/auth-forms";
import { LoadingBlock, PageTitle } from "@/components/ui";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingBlock className="mx-auto max-w-md px-5 py-20" />}>
      <Login />
    </Suspense>
  );
}

function Login() {
  const next = useSearchParams().get("next");
  return (
    <AuthCard title="Sign in" description="Book flights, manage your trips and use your wallet and points.">
      <PageTitle title="Sign in" />
      <SignInForm portal="CUSTOMER" next={next} registerHref={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} />
    </AuthCard>
  );
}
