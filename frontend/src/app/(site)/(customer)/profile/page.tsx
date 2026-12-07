"use client";

import { ProfileEditor } from "@/components/profile-editor";
import { Container, PageHeader, PageTitle } from "@/components/ui";

export default function ProfilePage() {
  return (
    <Container>
      <PageTitle title="Profile" />
      <PageHeader title="Profile" />
      <ProfileEditor />
    </Container>
  );
}
