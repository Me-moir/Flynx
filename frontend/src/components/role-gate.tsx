"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { portalHome, portalLogin, useAuth } from "@/lib/auth";
import { userRole } from "@/lib/labels";
import type { UserRole } from "@/lib/types";
import { Button, ButtonLink, LoadingBlock, Notice } from "./ui";

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-lg px-5 py-20">{children}</div>;
}

/**
 * Shows its children only to a signed-in person whose FLYNX role matches.
 * Everyone else is sent to the right sign-in page, profile form or portal.
 * (The API enforces the same rules; this only keeps the screens tidy.)
 */
export function RoleGate({ role, children }: { role: UserRole; children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "signed_out") router.replace(`${portalLogin[role]}?next=${encodeURIComponent(pathname)}`);
    else if (auth.status === "no_profile" && role === "CUSTOMER") router.replace(`/onboarding?next=${encodeURIComponent(pathname)}`);
    else if (auth.status === "no_profile" && role === "OWNER") router.replace("/owner/register");
  }, [auth.status, role, pathname, router]);

  if (!auth.configured)
    return (
      <Centered>
        <Notice tone="warn" title="Sign-in isn't set up yet">
          Add your Supabase URL and publishable key to <code className="font-semibold">frontend/.env.local</code>, then restart the dev server.
        </Notice>
      </Centered>
    );

  if (auth.status === "loading" || auth.status === "signed_out" || (auth.status === "no_profile" && role !== "ADMIN"))
    return (
      <Centered>
        <LoadingBlock lines={4} />
      </Centered>
    );

  if (auth.status === "error")
    return (
      <Centered>
        <Notice tone="danger" title="Can't reach FLYNX" action={<Button icon="refresh" size="sm" variant="secondary" onClick={() => void auth.refresh()}>Try again</Button>}>
          {auth.error}
        </Notice>
      </Centered>
    );

  if (auth.status === "inactive")
    return (
      <Centered>
        <Notice tone="danger" title="This account has been deactivated" action={<Button icon="log-out" size="sm" variant="secondary" onClick={() => void auth.signOut()}>Sign out</Button>}>
          Contact FLYNX support if you think this is a mistake.
        </Notice>
      </Centered>
    );

  if (auth.status === "no_profile")
    return (
      <Centered>
        <Notice tone="warn" title="No staff profile for this account" action={<Button icon="log-out" size="sm" variant="secondary" onClick={() => void auth.signOut()}>Sign out</Button>}>
          {auth.me?.email} isn&apos;t registered as FLYNX staff. An administrator has to add you first.
        </Notice>
      </Centered>
    );

  const profile = auth.profile!;
  if (profile.role !== role)
    return (
      <Centered>
        <h1 className="display-m">This area is for {userRole[role].toLowerCase()}s</h1>
        <p className="mt-2 text-ink-2">
          You&apos;re signed in as {profile.fullName}, a {userRole[profile.role].toLowerCase()}.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink icon="grid" href={portalHome[profile.role]}>Go to my portal</ButtonLink>
          <Button icon="log-in"
            variant="secondary"
            onClick={async () => {
              await auth.signOut();
              router.replace(portalLogin[role]);
            }}
          >
            Sign in with another account
          </Button>
        </div>
        <p className="mt-6 text-sm text-ink-3">
          <Link href="/" className="font-semibold text-blue hover:underline">
            FLYNX home
          </Link>
        </p>
      </Centered>
    );

  return <>{children}</>;
}
