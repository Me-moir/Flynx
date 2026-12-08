"use client";

import type { FormEvent } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { verificationStatus } from "@/lib/labels";
import type { UserProfile } from "@/lib/types";
import { emptyProfile, profileBody, profileFromUser, ProfileFields, type ProfileValues } from "./profile-form";
import { useToast } from "./toast";
import { Badge, Button, ButtonLink, Facts, FormError, Notice, Panel } from "./ui";

/** Edit form for the signed-in person's own profile (customers and aircraft owners). */
export function ProfileEditor({ owner }: { owner?: boolean }) {
  const auth = useAuth();
  const toast = useToast();
  const profile = auth.profile;
  const form = useForm<ProfileValues>(profile ? profileFromUser(profile) : emptyProfile);
  const provider = auth.session?.user.app_metadata?.provider as string | undefined;

  const save = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const updated = await api.put<UserProfile>("/api/account/profile", profileBody(form.values, Boolean(owner)));
      form.setValues(profileFromUser(updated));
      await auth.refresh();
      const reverify = owner && profile?.owner?.verificationStatus === "VERIFIED" && updated.owner?.verificationStatus === "PENDING";
      toast.show(reverify ? "Profile saved. Your new licence number is waiting for verification." : "Profile saved.");
    });
  };

  if (!profile) return null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel title={owner ? "Operator details" : "Personal details"} description={owner ? undefined : "These fill in the lead passenger when you book."}>
        <form onSubmit={save} noValidate className="space-y-5">
          <FormError message={form.formError} />
          {owner && profile.owner?.verificationStatus === "VERIFIED" && (
            <Notice tone="info">Changing your licence number pauses bookings for your aircraft until FLYNX checks the new one.</Notice>
          )}
          <ProfileFields values={form.values} set={form.set} errors={form.errors} owner={owner} />
          <div className="flex justify-end">
            <Button icon="check" type="submit" loading={form.submitting}>
              Save changes
            </Button>
          </div>
        </form>
      </Panel>
      <aside className="space-y-6">
        <Panel title="Sign-in">
          <Facts
            items={[
              ["Email", profile.email],
              ["Signs in with", provider === "google" ? "Google" : "Email and password"],
              ["Member since", date(profile.createdAt)],
            ]}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {provider !== "google" && (
              <ButtonLink icon="key" href="/reset-password" size="sm" variant="secondary">
                Change password
              </ButtonLink>
            )}
            <Button icon="log-out" size="sm" variant="ghost" onClick={() => void auth.signOut()}>
              Sign out
            </Button>
          </div>
        </Panel>
        {owner && profile.owner && (
          <Panel title="Verification">
            <p className="flex items-center gap-2 text-sm">
              <Badge tone={verificationStatus[profile.owner.verificationStatus].tone}>{verificationStatus[profile.owner.verificationStatus].label}</Badge>
              {profile.owner.verifiedAt && <span className="text-ink-3">since {date(profile.owner.verifiedAt)}</span>}
            </p>
            {profile.owner.verificationNotes && <p className="mt-2 text-sm text-ink-2">{profile.owner.verificationNotes}</p>}
          </Panel>
        )}
      </aside>
    </div>
  );
}
