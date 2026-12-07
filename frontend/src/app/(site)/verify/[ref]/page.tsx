"use client";

import { CircleCheck, CircleX } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RouteCodes } from "@/components/route";
import { Container, ErrorBlock, Facts, LoadingBlock, PageTitle, cx } from "@/components/ui";
import { dateTime } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { reservationStatus, tripType } from "@/lib/labels";
import type { BookingVerification } from "@/lib/types";

/** Where the e-ticket QR code points. Shows no personal details, only whether the booking is good to fly. */
export default function VerifyPage() {
  const { ref } = useParams<{ ref: string }>();
  const result = useApi<BookingVerification>(`/api/reservations/verify/${encodeURIComponent(ref)}`, undefined, { auth: false });
  const v = result.data;

  return (
    <Container narrow>
      <PageTitle title={`Booking ${ref}`} />
      <Link href="/verify" className="text-sm font-bold text-blue hover:underline">
        Check another booking
      </Link>
      {result.error ? (
        <div className="mt-6">
          {result.error.status === 404 ? (
            <Verdict ok={false} title={`No booking ${ref.toUpperCase()}`} body="Check the reference on the ticket. References use letters and numbers without 0, 1, I or O." />
          ) : (
            <ErrorBlock message={result.error.message} onRetry={result.reload} />
          )}
        </div>
      ) : !v ? (
        <LoadingBlock lines={6} className="mt-6" />
      ) : (
        <div className="mt-6 space-y-8">
          <Verdict
            ok={v.valid}
            title={v.valid ? "Valid for boarding" : `Not valid for boarding`}
            body={
              v.valid
                ? "This booking is confirmed and paid. Check the passenger's ID against the manifest."
                : `This booking is ${reservationStatus[v.status].label.toLowerCase()}.`
            }
          />
          <div className="rounded-[var(--radius-panel)] border border-rule bg-surface p-6">
            <p className="mb-4 text-sm text-ink-3">
              Booking <span className="code text-ink">{v.bookingRef}</span>
            </p>
            <RouteCodes
              size="lg"
              origin={{ code: v.originCode, city: v.originCity }}
              destination={{ code: v.destinationCode, city: v.destinationCity }}
              roundTrip={v.tripType === "ROUND_TRIP"}
            />
            <Facts
              className="mt-6"
              items={[
                ["Departure", dateTime(v.departAt)],
                ...(v.returnAt ? [["Return", dateTime(v.returnAt)] as [string, string]] : []),
                ["Trip", tripType[v.tripType]],
                ["Aircraft", `${v.aircraftModel}, ${v.registrationNo}`],
                ["Passengers", v.paxCount],
                ["Status", reservationStatus[v.status].label],
              ]}
            />
          </div>
        </div>
      )}
    </Container>
  );
}

function Verdict({ ok, title, body }: { ok: boolean; title: string; body: string }) {
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <div className={cx("flex items-start gap-4 rounded-[var(--radius-panel)] border px-5 py-5", ok ? "border-ok/30 bg-ok-tint" : "border-danger/30 bg-danger-tint")}>
      <Icon className={cx("size-9 shrink-0", ok ? "text-ok" : "text-danger")} aria-hidden />
      <div>
        <h1 className="font-semiwide text-[1.6rem] font-extrabold leading-tight">{title}</h1>
        <p className="mt-1 text-ink-2">{body}</p>
      </div>
    </div>
  );
}
