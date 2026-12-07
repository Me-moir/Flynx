"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, SignUpForm } from "@/components/auth-forms";
import { LoadingBlock, PageTitle } from "@/components/ui";
import { safeNext } from "@/lib/auth";

export default function RegisterPage() {
  return (
    <Suspense fallback={<LoadingBlock className="mx-auto max-w-md px-5 py-20" />}>
      <Register />
    </Suspense>
  );
}

function Register() {
  const next = safeNext(useSearchParams().get("next"), "/account");
  return (
    <AuthCard view="MPH" title="Create your account" description="Sign up, then add your name and birthday. You need to be 18 or older to book a charter.">
      <PageTitle title="Create an account" />
      <SignUpForm portal="CUSTOMER" next={next} signInHref={`/login?next=${encodeURIComponent(next)}`} />
    </AuthCard>
  );
}
