"use client";

import { useRouter } from "next/navigation";
import { useEffect, type FormEvent } from "react";
import { SignUpForm } from "@/components/auth-forms";
import { emptyProfile, profileBody, ProfileFields, type ProfileValues } from "@/components/profile-form";
import { useToast } from "@/components/toast";
import { Button, ButtonLink, FormError, LoadingBlock, Notice, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { portalHome, useAuth } from "@/lib/auth";
import { useForm } from "@/lib/hooks";

/**
 * Operator sign-up in two steps: create the login (Supabase), then the operator profile (FLYNX API).
 * Someone who already signed in with Google lands straight on step two.
 */
export default function OwnerRegisterPage() {
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const form = useForm<ProfileValues>(emptyProfile);

  useEffect(() => {
    if (auth.status === "ready" && auth.profile?.role === "OWNER") router.replace("/owner");
  }, [auth.status, auth.profile, router]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      await api.post("/api/account/register/owner", profileBody(form.values, true));
      await auth.refresh();
      toast.show("Your operator account is set up. Add your first aircraft while FLYNX checks your licence.");
      router.replace("/owner");
    });
  };

  if (auth.status === "loading" || (auth.status === "ready" && auth.profile?.role === "OWNER")) return <LoadingBlock lines={6} />;

  if (auth.status === "no_profile")
    return (
      <>
        <PageTitle title="Operator details" />
        <p className="text-sm text-ink-3">Step 2 of 2</p>
        <h1 className="mt-1 font-semiwide text-[1.85rem] font-extrabold leading-tight">Tell us about your operation</h1>
        <p className="mt-2 text-ink-2">
          Signed in as {auth.me?.email ?? auth.session?.user.email}. FLYNX checks your licence before customers can book your aircraft.
        </p>
        <form onSubmit={submit} noValidate className="mt-8 space-y-6">
          <FormError message={form.formError} />
          <ProfileFields values={form.values} set={form.set} errors={form.errors} owner />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" loading={form.submitting}>
              Create operator account
            </Button>
            <Button variant="ghost" onClick={() => void auth.signOut()}>
              Sign out
            </Button>
          </div>
        </form>
      </>
    );

  if (auth.status === "ready" && auth.profile)
    return (
      <>
        <PageTitle title="Operator sign-up" />
        <Notice
          tone="warn"
          title={`${auth.profile.email} is a ${auth.profile.role === "CUSTOMER" ? "customer" : "staff"} account`}
          action={
            <Button size="sm" variant="secondary" onClick={() => void auth.signOut()}>
              Sign out
            </Button>
          }
        >
          Operators need their own account. Sign out, then sign up again with your business email.
        </Notice>
        <div className="mt-6">
          <ButtonLink href={portalHome[auth.profile.role]} variant="ghost">
            Back to my account
          </ButtonLink>
        </div>
      </>
    );

  return (
    <>
      <PageTitle title="List your aircraft" />
      <p className="text-sm text-ink-3">Step 1 of 2</p>
      <h1 className="mt-1 font-semiwide text-[1.85rem] font-extrabold leading-tight">List your aircraft on FLYNX</h1>
      <p className="mt-2 text-ink-2">Create your sign-in first. Next, you&apos;ll add your operator licence and contact details.</p>
      <div className="mt-8">
        <SignUpForm portal="OWNER" next="/owner/register" signInHref="/owner/login" />
      </div>
    </>
  );
}
