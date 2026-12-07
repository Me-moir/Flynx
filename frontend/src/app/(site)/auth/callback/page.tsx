"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { destinationAfterSignIn, type Portal } from "@/components/auth-forms";
import { LoadingBlock, Notice, PageTitle } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { authErrorMessage, getSupabase } from "@/lib/supabase";

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<LoadingBlock className="mx-auto max-w-md px-5 py-20" />}>
      <Callback />
    </Suspense>
  );
}

/** Google sign-in and email confirmation links land here. */
function Callback() {
  const params = useSearchParams();
  const router = useRouter();
  const auth = useAuth();
  const [problem, setProblem] = useState<string | null>(null);
  const portal = (["CUSTOMER", "OWNER", "ADMIN"].includes(params.get("portal") ?? "") ? params.get("portal") : "CUSTOMER") as Portal;
  const next = params.get("next");
  const urlError = params.get("error_description") ?? params.get("error");

  useEffect(() => {
    if (urlError) return;
    let active = true;
    (async () => {
      const { data, error } = await getSupabase().auth.getSession();
      if (!active) return;
      if (error || !data.session) {
        setProblem(authErrorMessage(error?.message) || "This sign-in link has expired. Try signing in again.");
        return;
      }
      const me = await auth.refresh();
      if (!active) return;
      const result = destinationAfterSignIn(me, portal, next);
      if (result.href) router.replace(result.href);
      else setProblem(result.message ?? "Sign-in failed.");
    })();
    return () => {
      active = false;
    };
    // Run once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const message = urlError ? authErrorMessage(urlError) : problem;
  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <PageTitle title="Signing you in" />
      {message ? (
        <Notice tone="danger" title="We couldn't sign you in">
          {message}{" "}
          <Link href={portal === "OWNER" ? "/owner/login" : portal === "ADMIN" ? "/admin/login" : "/login"} className="font-semibold text-blue hover:underline">
            Back to sign in
          </Link>
        </Notice>
      ) : (
        <div className="space-y-3">
          <p className="font-semibold">Signing you in…</p>
          <LoadingBlock lines={2} />
        </div>
      )}
    </div>
  );
}
