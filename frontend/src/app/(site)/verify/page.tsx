"use client";

import { QrCode } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Container, cx, PageHeader, PageTitle, TextField } from "@/components/ui";

export default function VerifyLookupPage() {
  const router = useRouter();
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string>();
  const preview = ref.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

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
      <form onSubmit={submit} noValidate className="glass grid max-w-2xl overflow-hidden rounded-sheet sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:p-8">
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
          <Button icon="shield" type="submit" className="sm:mt-[1.6rem]">
            Check
          </Button>
        </div>
        {/* The ticket stub echoes the reference as it is typed. */}
        <div aria-hidden className="relative hidden flex-col items-center justify-center gap-3 border-l border-dashed border-rule-strong bg-ink/[0.035] p-6 sm:flex">
          <span className="absolute -left-3 -top-3 size-6 rounded-full bg-paper" />
          <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-paper" />
          <QrCode className="size-14 text-ink-3" strokeWidth={1.25} />
          <p className={cx("code text-lg tracking-[0.12em]", preview ? "text-ink" : "text-ink-3/50")}>{preview || "N6MZY2"}</p>
        </div>
      </form>
    </Container>
  );
}
