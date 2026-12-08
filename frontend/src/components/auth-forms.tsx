"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { portalHome, portalLogin, safeNext, useAuth } from "@/lib/auth";
import { userRole } from "@/lib/labels";
import { PLACE_PHOTOS } from "@/lib/place-photos";
import { authErrorMessage, getSupabase } from "@/lib/supabase";
import type { MeResponse, UserRole } from "@/lib/types";
import { DestinationPhoto } from "./destination-photo";
import { Button, FormError, Notice, TextField } from "./ui";

export type Portal = UserRole;

const portalNoun: Record<Portal, string> = {
  CUSTOMER: "customer",
  OWNER: "operator",
  ADMIN: "staff",
};

/** Where to send someone after Supabase has signed them in, based on their FLYNX profile. */
export function destinationAfterSignIn(me: MeResponse | null, portal: Portal, next: string | null): { href?: string; message?: string } {
  if (!me) return { message: "We couldn't load your FLYNX profile. Check that the API is running, then try again." };
  if (me.status === "inactive") return { message: "This account has been deactivated. Contact FLYNX support if you think this is a mistake." };
  if (me.status === "no_profile") {
    if (portal === "OWNER") return { href: "/owner/register" };
    if (portal === "ADMIN")
      return { message: `There's no staff profile for ${me.email ?? "this email"}. An administrator has to add you first.` };
    return { href: `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}` };
  }
  const role = me.profile!.role;
  if (role === portal) return { href: safeNext(next, portalHome[role]) };
  return { href: portalHome[role] };
}

export function SupabaseNotConfigured() {
  return (
    <Notice tone="warn" title="Sign-in isn't set up yet">
      Add your Supabase project URL and publishable key to <code className="font-semibold">frontend/.env.local</code> (see the README), then restart{" "}
      <code className="font-semibold">npm run dev</code>.
    </Notice>
  );
}

export function GoogleButton({ portal, next, label = "Continue with Google" }: { portal: Portal; next?: string | null; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("portal", portal);
    if (next) callback.searchParams.set("next", next);
    const { error: err } = await getSupabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback.toString() } });
    if (err) {
      setError(authErrorMessage(err.message));
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <Button variant="secondary" size="lg" className="w-full" onClick={go} loading={busy}>
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
        </svg>
        {label}
      </Button>
      <FormError message={error} />
    </div>
  );
}

function Divider({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-3 text-[0.8125rem] text-ink-3" aria-hidden>
      <span className="h-px flex-1 bg-rule" />
      {children}
      <span className="h-px flex-1 bg-rule" />
    </div>
  );
}

/** Email and password (or Google) sign-in for one of the three portals. */
export function SignInForm({ portal, next, registerHref }: { portal: Portal; next: string | null; registerHref?: string }) {
  const auth = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [wrongPortal, setWrongPortal] = useState<UserRole | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in with the right kind of account: go straight in.
  useEffect(() => {
    if (busy || auth.status !== "ready" || !auth.profile) return;
    if (auth.profile.role === portal) router.replace(safeNext(next, portalHome[portal]));
  }, [auth.status, auth.profile, portal, next, router, busy]);

  if (!auth.configured) return <SupabaseNotConfigured />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!email.trim()) found.email = "Enter your email address.";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter a valid email address, like name@example.com.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    setMessage(null);
    setWrongPortal(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setMessage(authErrorMessage(error.message));
      setBusy(false);
      return;
    }
    const me = await auth.refresh();
    const result = destinationAfterSignIn(me, portal, next);
    if (me?.status === "ok" && me.profile && me.profile.role !== portal) {
      setWrongPortal(me.profile.role);
      setBusy(false);
      return;
    }
    if (result.href) router.replace(result.href);
    else {
      setMessage(result.message ?? "Sign-in failed.");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {wrongPortal && (
        <Notice
          tone="info"
          title={`You're signed in with a ${userRole[wrongPortal].toLowerCase()} account`}
          action={
            <Link href={portalHome[wrongPortal]} className="font-semibold text-blue hover:underline">
              Open it
            </Link>
          }
        >
          This page is the {portalNoun[portal]} sign-in.
        </Notice>
      )}
      {portal !== "ADMIN" && (
        <>
          <GoogleButton portal={portal} next={next} />
          <Divider>or use your email</Divider>
        </>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={message} />
        <TextField label="Email" type="email" autoComplete="email" value={email} onValue={setEmail} error={errors.email} />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onValue={setPassword}
          error={errors.password}
          hint={
            <Link href="/forgot-password" className="font-semibold text-blue hover:underline">
              Forgot your password?
            </Link>
          }
        />
        <Button icon="log-in" type="submit" size="lg" className="w-full" loading={busy}>
          Sign in
        </Button>
      </form>
      {portal === "ADMIN" && <GoogleButton portal={portal} next={next} label="Sign in with Google" />}
      {registerHref && (
        <p className="text-center text-sm text-ink-2">
          New to FLYNX?{" "}
          <Link href={registerHref} className="font-semibold text-blue hover:underline">
            Create an account
          </Link>
        </p>
      )}
    </div>
  );
}

/** Creates the Supabase login. The FLYNX profile is filled in right after (onboarding). */
export function SignUpForm({ portal, next, signInHref }: { portal: Exclude<Portal, "ADMIN">; next: string; signInHref: string }) {
  const auth = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!auth.configured) return <SupabaseNotConfigured />;

  if (sentTo)
    return (
      <Notice tone="ok" title="Check your inbox">
        We sent a confirmation link to <b>{sentTo}</b>. Open it on this device to finish creating your account. If it doesn&apos;t arrive in a few minutes, check
        your spam folder.
      </Notice>
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter a valid email address, like name@example.com.";
    if (password.length < 8) found.password = "Use at least 8 characters.";
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) found.password = "Use both letters and numbers.";
    if (confirm !== password) found.confirm = "The passwords don't match.";
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("portal", portal);
    callback.searchParams.set("next", next);
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: callback.toString() },
    });
    if (error) {
      setMessage(authErrorMessage(error.message));
      setBusy(false);
      return;
    }
    if (data.session) {
      // Email confirmation is off in this Supabase project: continue straight to the profile form.
      await auth.refresh();
      router.replace(portal === "OWNER" ? "/owner/register" : `/onboarding?next=${encodeURIComponent(next)}`);
      return;
    }
    setSentTo(email.trim());
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <GoogleButton portal={portal} next={portal === "OWNER" ? "/owner/register" : next} label="Sign up with Google" />
      <Divider>or use your email</Divider>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={message} />
        <TextField label="Email" type="email" autoComplete="email" value={email} onValue={setEmail} error={errors.email} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onValue={setPassword}
          error={errors.password}
          hint="At least 8 characters, with letters and numbers."
        />
        <TextField label="Confirm password" type="password" autoComplete="new-password" value={confirm} onValue={setConfirm} error={errors.confirm} />
        <Button icon="user-plus" type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
      <p className="text-center text-sm text-ink-2">
        Already have an account?{" "}
        <Link href={signInHref} className="font-semibold text-blue hover:underline">
          Sign in
        </Link>
      </p>
      <p className="text-center text-[0.75rem] text-ink-3">FLYNX never sees or stores your password. Sign-in is handled by Supabase Auth.</p>
    </div>
  );
}

/** Centered card used by the customer sign-in pages. */
/** The window beside the customer sign-in forms: one destination per page. */
const authViews = {
  ENI: "Bacuit Bay, El Nido, Palawan",
  MPH: "White Beach, Boracay",
  BAG: "The Benguet mountains from Baguio",
} as const;

export function AuthCard({
  title,
  description,
  children,
  view = "ENI",
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  view?: keyof typeof authViews;
}) {
  return (
    <div className="mx-auto grid w-full max-w-116 items-center gap-16 px-4 py-10 sm:py-16 lg:max-w-248 lg:grid-cols-[29rem_minmax(0,1fr)]">
      <div className="glass rounded-sheet px-6 py-8 sm:px-9 sm:py-10">
        <h1 className="display-m sm:text-[2rem]">{title}</h1>
        {description && <p className="mt-2.5 text-ink-2">{description}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <figure className="hidden lg:block">
        <div className="mx-auto w-full max-w-[20rem] rounded-[46%/35%] bg-[linear-gradient(160deg,var(--glass-edge),transparent_60%)] p-2.25 shadow-(--shadow-float) ring-1 ring-rule">
          <DestinationPhoto code={view} sizes="320px" priority className="w-full" />
        </div>
        <figcaption className="mt-6 text-center text-sm text-ink-3">
          {authViews[view]}
          <span className="mt-1 block text-[0.75rem]">
            Photo by{" "}
            <Link href="/credits" className="underline decoration-rule underline-offset-2 hover:text-ink">
              {PLACE_PHOTOS[view].author}, {PLACE_PHOTOS[view].license}
            </Link>
          </span>
        </figcaption>
      </figure>
    </div>
  );
}

export { portalLogin };
