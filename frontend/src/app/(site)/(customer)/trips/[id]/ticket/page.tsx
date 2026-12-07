"use client";

import { Printer } from "lucide-react";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";
import { Badge, Button, ButtonLink, Container, ErrorBlock, LoadingBlock, Notice, PageTitle } from "@/components/ui";
import { date, dateTime, duration, plainDate, time } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { crewRole, reservationStatus } from "@/lib/labels";
import type { Ticket } from "@/lib/types";

export default function TicketPage() {
  const { id } = useParams<{ id: string }>();
  const ticket = useApi<Ticket>(`/api/reservations/${id}/ticket`);
  const [qr, setQr] = useState<string | null>(null);
  const ref = ticket.data?.reservation.bookingRef;

  useEffect(() => {
    if (!ref) return;
    let active = true;
    QRCode.toDataURL(`${window.location.origin}/verify/${ref}`, { margin: 1, width: 320, color: { dark: "#1f2022", light: "#ffffff" } }).then((url) => {
      if (active) setQr(url);
    });
    return () => {
      active = false;
    };
  }, [ref]);

  if (ticket.error)
    return (
      <Container narrow>
        {ticket.error.status === 409 ? (
          <Notice tone="warn" title="No e-ticket yet" action={<ButtonLink href={`/trips/${id}/pay`} size="sm">Pay now</ButtonLink>}>
            {ticket.error.message}
          </Notice>
        ) : (
          <ErrorBlock message={ticket.error.message} onRetry={ticket.reload} />
        )}
      </Container>
    );
  if (!ticket.data)
    return (
      <Container narrow>
        <LoadingBlock lines={10} />
      </Container>
    );

  const t = ticket.data;
  const r = t.reservation;
  const legs = [
    { label: "Outbound", from: r.origin, to: r.destination, depart: r.departAt, arrive: r.arrivalAt },
    ...(r.returnAt && r.returnArrivalAt ? [{ label: "Return", from: r.destination, to: r.origin, depart: r.returnAt, arrive: r.returnArrivalAt }] : []),
  ];

  return (
    <Container className="max-w-4xl">
      <PageTitle title={`E-ticket ${r.bookingRef}`} />
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <ButtonLink href={`/trips/${r.id}`} variant="ghost" size="sm">
          Back to booking
        </ButtonLink>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden /> Print or save as PDF
        </Button>
      </div>

      {/* The boarding pass: main section and a tear-off stub with the QR code */}
      <article className="glass print-plain relative grid overflow-hidden rounded-sheet md:grid-cols-[1fr_15rem]">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,#8ee6b8,var(--accent)_45%,#58595b)] md:col-span-2" />
        <div className="p-6 pt-8 sm:p-8 sm:pt-10">
          <header className="flex items-center justify-between gap-4 border-b border-rule pb-4">
            <span className="flex items-center gap-2">
              <BrandMark className="size-7 text-ink" />
              <span className="font-wide text-lg font-normal">FLYNX</span>
              <span className="ml-2 text-sm text-ink-3">E-ticket and itinerary</span>
            </span>
            <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge>
          </header>

          {legs.map((leg) => (
            <section key={leg.label} className="border-b border-rule py-6 last:border-0">
              <p className="mb-3 text-[0.8125rem] text-ink-3">
                {leg.label}, {date(leg.depart)}
              </p>
              <div className="grid grid-cols-[auto_1fr_auto] items-end gap-4">
                <div>
                  <p className="font-wide text-[2.75rem] font-normal leading-none">{leg.from.code}</p>
                  <p className="mt-1 text-sm text-ink-2">{leg.from.city}</p>
                </div>
                <svg viewBox="0 0 200 20" preserveAspectRatio="none" className="mb-6 h-5 w-full text-accent" aria-hidden>
                  <path d="M4 16 Q100 -6 196 16" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="text-right">
                  <p className="font-wide text-[2.75rem] font-normal leading-none">{leg.to.code}</p>
                  <p className="mt-1 text-sm text-ink-2">{leg.to.city}</p>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-[0.75rem] text-ink-3">Departs</dt>
                  <dd className="code text-lg">{time(leg.depart)}</dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-ink-3">Arrives (est.)</dt>
                  <dd className="code text-lg">{time(leg.arrive)}</dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-ink-3">Flight time</dt>
                  <dd className="font-semibold">{duration(r.estFlightMinutes)}</dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-ink-3">Report by</dt>
                  <dd className="code text-lg">{time(new Date(new Date(leg.depart).getTime() - 30 * 60_000))}</dd>
                </div>
              </dl>
            </section>
          ))}

          <div className="grid gap-6 border-t border-rule pt-6 text-sm sm:grid-cols-2">
            <div>
              <h2 className="text-[0.75rem] font-semibold text-ink-3">Aircraft and operator</h2>
              <p className="mt-1 font-semibold">
                {r.aircraft.model}, <span className="code">{r.aircraft.registrationNo}</span>
              </p>
              <p className="text-ink-2">
                {t.operatorName}
                {t.operatorPhone && `, ${t.operatorPhone}`}
              </p>
              {t.crew.length > 0 && (
                <p className="mt-2 text-ink-2">Crew: {t.crew.map((c) => `${c.name} (${crewRole[c.role].toLowerCase()})`).join(", ")}</p>
              )}
            </div>
            <div>
              <h2 className="text-[0.75rem] font-semibold text-ink-3">Passengers</h2>
              <ol className="mt-1 space-y-0.5">
                {r.passengers.map((p, i) => (
                  <li key={p.id}>
                    {i + 1}. <span className="font-semibold">{p.fullName}</span>
                    {p.birthDate && <span className="text-ink-3">, born {plainDate(p.birthDate)}</span>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {r.specialRequests && <p className="mt-4 text-sm text-ink-2">Requests: {r.specialRequests}</p>}
          <p className="mt-6 text-[0.75rem] text-ink-3">
            Issued {dateTime(t.issuedAt)}. Bring a valid government ID for every passenger. Times are Philippine time; the operator confirms the final schedule.
          </p>
        </div>

        {/* Tear-off stub */}
        <aside className="relative flex flex-col items-center justify-center gap-3 border-t-2 border-dashed border-rule-strong bg-ink/[0.035] px-6 py-8 text-center md:border-l-2 md:border-t-0">
          <span className="absolute -left-3 -top-3 hidden size-6 rounded-full bg-paper md:block" aria-hidden />
          <span className="absolute -bottom-3 -left-3 hidden size-6 rounded-full bg-paper md:block" aria-hidden />
          <p className="text-[0.75rem] text-ink-3">Booking reference</p>
          <p className="code font-wide text-[2rem] font-normal leading-none tracking-[0.12em]">{r.bookingRef}</p>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code for booking ${r.bookingRef}`} className="size-44 rounded-[14px] bg-white p-2" />
          ) : (
            <span className="skeleton size-44 rounded-[14px]" aria-hidden />
          )}
          <p className="text-[0.75rem] text-ink-3">Scan at the terminal to check this booking</p>
          <p className="text-sm font-semibold">
            {r.paxCount} {r.paxCount === 1 ? "passenger" : "passengers"}
          </p>
        </aside>
      </article>
    </Container>
  );
}
