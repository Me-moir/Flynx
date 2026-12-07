"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Container, PageHeader, PageTitle, TextField } from "@/components/ui";

export default function VerifyLookupPage() {
  const router = useRouter();
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = ref.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 6) {
      setError("A booking reference has 6 letters and numbers, like N6MZY2.");
      return;
    }
    router.push(`/verify/${clean}`);
  };

  return (
    <Container narrow>
      <PageTitle title="Check a booking" />
      <PageHeader
        title="Check a booking"
        description="Enter the 6-character reference from an e-ticket to see whether it is valid for boarding. Operators can also scan the QR code on the ticket."
      />
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4 sm:flex-row sm:items-start">
        <TextField
          label="Booking reference"
          value={ref}
          onValue={(v) => {
            setRef(v);
            setError(undefined);
          }}
          placeholder="N6MZY2"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={8}
          error={error}
          className="flex-1"
        />
        <Button type="submit" className="sm:mt-[1.6rem]">
          Check
        </Button>
      </form>
    </Container>
  );
}
