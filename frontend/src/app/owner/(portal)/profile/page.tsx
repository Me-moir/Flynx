"use client";

import { ProfileEditor } from "@/components/profile-editor";
import { PageHeader, PageTitle } from "@/components/ui";

export default function OwnerProfilePage() {
  return (
    <>
      <PageTitle title="Operator profile" />
      <PageHeader title="Operator profile" description="Customers see your company name on listings and e-tickets. FLYNX uses your licence number to verify you." />
      <ProfileEditor owner />
    </>
  );
}
