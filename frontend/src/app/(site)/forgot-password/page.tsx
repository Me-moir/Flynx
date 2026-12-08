"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthCard, SupabaseNotConfigured } from "@/components/auth-forms";
import { Button, FormError, Notice, PageTitle, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { authErrorMessage, getSupabase } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter the email address you signed up with.");
      return;
    }
    setError(undefined);
    setMessage(null);
    setBusy(true);
    const { error: err } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (err) setMessage(authErrorMessage(err.message));
    else setSent(true);
  };

  return (
    <AuthCard view="BAG" title="Reset your password" description="We'll email you a link to choose a new password. Accounts that use Google sign-in don't have a FLYNX password.">
      <PageTitle title="Reset your password" />
      {!auth.configured ? (
        <SupabaseNotConfigured />
      ) : sent ? (
        <Notice tone="ok" title="Check your inbox">
          If an account uses <b>{email.trim()}</b>, a reset link is on its way. Open it in this browser.
        </Notice>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormError message={message} />
          <TextField label="Email" type="email" autoComplete="email" value={email} onValue={setEmail} error={error} />
          <Button icon="send" type="submit" size="lg" className="w-full" loading={busy}>
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-blue hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
