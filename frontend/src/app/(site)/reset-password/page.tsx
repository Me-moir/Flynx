"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthCard, SupabaseNotConfigured } from "@/components/auth-forms";
import { Button, FormError, LoadingBlock, Notice, PageTitle, TextField } from "@/components/ui";
import { portalHome, useAuth } from "@/lib/auth";
import { authErrorMessage, getSupabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const auth = useAuth();
  const router = useRouter();
  const [linkState, setLinkState] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The link's one-time code is exchanged for a session when the Supabase client starts.
  useEffect(() => {
    if (!auth.configured) return;
    let active = true;
    getSupabase()
      .auth.getSession()
      .then(({ data }) => {
        if (active) setLinkState(data.session ? "ok" : "invalid");
      });
    return () => {
      active = false;
    };
  }, [auth.configured]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (password.length < 8) found.password = "Use at least 8 characters.";
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) found.password = "Use both letters and numbers.";
    if (confirm !== password) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const { error } = await getSupabase().auth.updateUser({ password });
    if (error) {
      setMessage(authErrorMessage(error.message));
      setBusy(false);
      return;
    }
    const me = await auth.refresh();
    router.replace(me?.profile ? portalHome[me.profile.role] : "/onboarding");
  };

  return (
    <AuthCard view="BAG" title="Choose a new password">
      <PageTitle title="Choose a new password" />
      {!auth.configured ? (
        <SupabaseNotConfigured />
      ) : linkState === "checking" ? (
        <LoadingBlock lines={3} />
      ) : linkState === "invalid" ? (
        <Notice tone="warn" title="This link has expired or was opened in another browser">
          Reset links work once, in the browser where you asked for them.{" "}
          <Link href="/forgot-password" className="font-semibold text-blue hover:underline">
            Request a new link
          </Link>
          .
        </Notice>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormError message={message} />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            onValue={setPassword}
            error={errors.password}
            hint="At least 8 characters, with letters and numbers."
          />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onValue={setConfirm} error={errors.confirm} />
          <Button icon="key" type="submit" size="lg" className="w-full" loading={busy}>
            Save new password
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
