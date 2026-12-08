"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { emptyProfile, ProfileFields, profileBody, type ProfileValues } from "@/components/profile-form";
import { useToast } from "@/components/toast";
import { Button, Container, FormError, LoadingBlock, PageHeader, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { portalHome, safeNext, useAuth } from "@/lib/auth";
import { useForm } from "@/lib/hooks";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<LoadingBlock className="mx-auto max-w-2xl px-5 py-16" />}>
      <Onboarding />
    </Suspense>
  );
}

function Onboarding() {
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const next = safeNext(useSearchParams().get("next"), "/account");
  const form = useForm<ProfileValues>(emptyProfile);
  const [prefilled, setPrefilled] = useState(false);
  const setValues = form.setValues;

  useEffect(() => {
    if (auth.status === "signed_out") router.replace(`/login?next=${encodeURIComponent("/onboarding")}`);
    if (auth.status === "ready" && auth.profile) router.replace(portalHome[auth.profile.role]);
  }, [auth.status, auth.profile, router]);

  // Suggest the name from the Google account (the person can change it).
  useEffect(() => {
    if (prefilled || !auth.session) return;
    const meta = auth.session.user.user_metadata as Record<string, string | undefined>;
    const full = meta.full_name ?? meta.name ?? "";
    const first = meta.given_name ?? full.split(" ").slice(0, -1).join(" ");
    const last = meta.family_name ?? (full.includes(" ") ? full.split(" ").slice(-1)[0] : "");
    const timer = window.setTimeout(() => {
      if (first || last) setValues((v) => ({ ...v, firstName: v.firstName || first, lastName: v.lastName || last }));
      setPrefilled(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [auth.session, prefilled, setValues]);

  if (auth.status !== "no_profile") return <LoadingBlock className="mx-auto max-w-2xl px-5 py-16" />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      await api.post("/api/account/register/customer", profileBody(form.values, false));
      await auth.refresh();
      toast.show("Welcome to FLYNX. Your account is ready.");
      router.replace(next);
    });
  };

  return (
    <Container narrow>
      <PageTitle title="Finish your profile" />
      <PageHeader
        title="Finish your profile"
        description={`Signed in as ${auth.me?.email ?? auth.session?.user.email ?? ""}. Operators use these details for the passenger manifest, so enter your name as it appears on your ID.`}
      />
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormError message={form.formError} />
        <ProfileFields values={form.values} set={form.set} errors={form.errors} />
        <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-5">
          <Button icon="user-plus" type="submit" size="lg" loading={form.submitting}>
            Create my profile
          </Button>
          <Button icon="log-out" variant="ghost" onClick={() => void auth.signOut()}>
            Sign out
          </Button>
        </div>
      </form>
    </Container>
  );
}
