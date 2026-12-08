"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { countdown, dateTime, duration, fromPhInput, km, peso, plainDate, toPhInput } from "@/lib/format";
import { useApi, useForm, useNow } from "@/lib/hooks";
import { paymentMethod, paymentStatus, reservationStatus, tripType } from "@/lib/labels";
import type { Reservation } from "@/lib/types";
import { fareFromReservation, FareBreakdown } from "../fare";
import { isTrackingWindow, LiveFlightPanel } from "../live-map";
import { ConfirmButton, Modal } from "../modal";
import { CancelReservationButton, EditDetailsButton } from "../reservation-actions";
import { RouteCodes } from "../route";
import { useToast } from "../toast";
import { Badge, Button, ErrorBlock, Facts, FormError, LoadingBlock, Notice, PageHeader, PageTitle, Panel, TextAreaField, TextField } from "../ui";

/** One booking, as the operator or FLYNX staff see it: manifest, money and the actions they can take. */
export function ReservationConsole({ id, admin, basePath }: { id: string; admin?: boolean; basePath: string }) {
  const router = useRouter();
  const toast = useToast();
  const trip = useApi<Reservation>(`/api/reservations/${id}`);
  const now = useNow(1000);
  const r = trip.data;

  if (trip.error) return <ErrorBlock message={trip.error.message} onRetry={trip.reload} />;
  if (!r) return <LoadingBlock lines={12} />;

  const status = reservationStatus[r.status];
  const lastArrival = r.returnArrivalAt ?? r.arrivalAt;
  const live = (r.status === "CONFIRMED" || r.status === "COMPLETED") && isTrackingWindow(r.departAt, lastArrival, now);
  const holdLeft = r.holdExpiresAt ? new Date(r.holdExpiresAt).getTime() - now : 0;
  const canReschedule = (r.status === "PENDING" || r.status === "CONFIRMED") && new Date(r.departAt).getTime() > now;
  const update = (u: Reservation, message: string) => {
    trip.setData(u);
    toast.show(message);
  };

  return (
    <>
      <PageTitle title={`Booking ${r.bookingRef}`} />
      <PageHeader
        back={{ href: basePath, label: "Bookings" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Booking <span className="code">{r.bookingRef}</span>
            <Badge tone={status.tone}>{status.label}</Badge>
          </span>
        }
        description={`Booked by ${r.customer.fullName} on ${dateTime(r.createdAt)}.`}
        actions={
          <>
            {r.canComplete && (
              <ConfirmButton
                label="Mark as flown"
                icon="check"
                variant="primary"
                tone="primary"
                size="md"
                title={`Mark ${r.bookingRef} as flown?`}
                body={<p>The customer earns their points and the booking moves to their past trips. This can&apos;t be undone.</p>}
                confirmLabel="Mark as flown"
                onConfirm={async () => update(await api.post<Reservation>(`/api/reservations/${r.id}/complete`), `${r.bookingRef} marked as flown.`)}
              />
            )}
            {canReschedule && <RescheduleButton reservation={r} onSaved={(u) => update(u, `${u.bookingRef} rescheduled to ${dateTime(u.departAt)}.`)} />}
            {admin && r.canEditDetails && <EditDetailsButton reservation={r} onSaved={(u) => update(u, "Passenger details saved.")} />}
            {r.canCancel && (
              <CancelReservationButton
                reservation={r}
                onCancelled={(u) => update(u, u.amountRefunded > 0 ? `Booking cancelled. ${peso(u.amountRefunded)} refunded to the customer.` : "Booking cancelled.")}
              />
            )}
            {admin && (
              <ConfirmButton
                label="Delete"
                icon="trash"
                size="md"
                title={`Delete ${r.bookingRef}?`}
                body={<p>Deleting removes the booking and its passenger list. Only unpaid or cancelled bookings without payments can be deleted; the others are kept for the records.</p>}
                confirmLabel="Delete booking"
                onConfirm={async () => {
                  await api.del(`/api/reservations/${r.id}`);
                  toast.show(`${r.bookingRef} deleted.`);
                  router.push(basePath);
                }}
              />
            )}
          </>
        }
      />

      {r.status === "PENDING" && (
        <Notice tone={holdLeft > 0 ? "warn" : "danger"} className="mb-8" title={holdLeft > 0 ? `Waiting for payment, ${countdown(holdLeft)} left` : "Hold expired"}>
          {holdLeft > 0
            ? "The aircraft is held for this customer until they pay. If they don't, the booking is cancelled automatically."
            : "The customer didn't pay in time. FLYNX cancels the booking and frees the aircraft within a minute."}
        </Notice>
      )}
      {r.status === "CANCELLED" && (
        <Notice tone="info" className="mb-8" title={`Cancelled ${dateTime(r.cancelledAt)}`}>
          {r.cancellationReason}
          {r.amountRefunded > 0 && ` ${peso(r.amountRefunded)} was refunded.`}
        </Notice>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-8">
          <div className="glass rounded-[26px] px-6 py-6">
            <RouteCodes size="lg" origin={r.origin} destination={r.destination} departAt={r.departAt} arrivalAt={r.arrivalAt} roundTrip={r.tripType === "ROUND_TRIP"} />
            <Facts
              className="mt-6"
              items={[
                ["Departure", dateTime(r.departAt)],
                ["Arrival", `${dateTime(r.arrivalAt)} (estimated)`],
                ...(r.returnAt ? ([["Return", `${dateTime(r.returnAt)}, landing about ${dateTime(r.returnArrivalAt)}`]] as [string, string][]) : []),
                ["Trip", `${tripType[r.tripType]}, ${duration(r.estFlightMinutes)} each way, ${km(r.distanceKm)}`],
                ["Aircraft", `${r.aircraft.model}, ${r.aircraft.registrationNo}${admin ? `, ${r.aircraft.operatorName}` : ""}`],
                ["Customer", [r.customer.fullName, r.customer.email, r.customer.phoneNo].filter(Boolean).join(", ")],
              ]}
            />
          </div>

          {(r.status === "CONFIRMED" || r.status === "COMPLETED") && (
            <LiveFlightPanel reservationId={r.id} live={live} origin={r.origin} destination={r.destination} />
          )}

          <Panel title="Passenger manifest" description={r.insured ? "Every passenger is covered by FLYNX travel insurance." : "Travel insurance was not added."} flush>
            <ol className="divide-y divide-rule/70">
              {r.passengers.map((p, i) => (
                <li key={p.id} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[2rem_1fr_auto]">
                  <span className="font-semibold text-ink-3">{i + 1}</span>
                  <span>
                    <span className="font-semibold">{p.fullName}</span>
                    {p.isLead && <span className="ml-2 text-ink-3">lead passenger</span>}
                  </span>
                  <span className="text-ink-3">
                    {[p.nationality, p.birthDate && `born ${plainDate(p.birthDate)}`, p.idDocumentNo && `ID ${p.idDocumentNo}`].filter(Boolean).join(", ") || "No ID details yet"}
                  </span>
                </li>
              ))}
            </ol>
            {r.specialRequests && (
              <div className="border-t border-rule px-5 py-3 text-sm">
                <span className="text-ink-3">Special requests: </span>
                {r.specialRequests}
              </div>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Fare">
            <FareBreakdown fare={fareFromReservation(r)} />
            <p className="mt-3 text-[0.8125rem] text-ink-2">
              Paid {peso(r.amountPaid)}
              {r.amountRefunded > 0 && `, refunded ${peso(r.amountRefunded)}`}.
            </p>
          </Panel>
          <Panel title="Payments" flush>
            {r.payments.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-3">No payments yet.</p>
            ) : (
              <ul className="divide-y divide-rule/70 text-sm">
                {r.payments.map((p) => (
                  <li key={p.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">{peso(p.amount)}</span>
                      <Badge tone={paymentStatus[p.status].tone}>{paymentStatus[p.status].label}</Badge>
                    </div>
                    <p className="text-ink-2">{p.methodDetail ?? paymentMethod[p.method]}</p>
                    <p className="text-[0.75rem] text-ink-3">
                      {dateTime(p.createdAt)}
                      {p.gatewayRef && `, ref ${p.gatewayRef}`}
                    </p>
                    {p.failureReason && <p className="text-[0.75rem] text-danger">{p.failureReason}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {r.status === "CONFIRMED" && r.canCancel && (
            <p className="text-[0.8125rem] text-ink-3">If you cancel, the customer gets a full refund and their points back, whatever the time to departure.</p>
          )}
        </aside>
      </div>
    </>
  );
}

/** Move a booking to a new time (same fare). The API checks the aircraft is free at the new time. */
function RescheduleButton({ reservation: r, onSaved }: { reservation: Reservation; onSaved: (r: Reservation) => void }) {
  const [open, setOpen] = useState(false);
  const form = useForm({ departAt: toPhInput(r.departAt), returnAt: toPhInput(r.returnAt), specialRequests: r.specialRequests ?? "" });

  const openDialog = () => {
    form.setValues({ departAt: toPhInput(r.departAt), returnAt: toPhInput(r.returnAt), specialRequests: r.specialRequests ?? "" });
    form.setErrors({});
    form.setFormError(null);
    setOpen(true);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const updated = await api.put<Reservation>(`/api/reservations/${r.id}`, {
        departAt: fromPhInput(form.values.departAt) ?? null,
        returnAt: r.tripType === "ROUND_TRIP" ? (fromPhInput(form.values.returnAt) ?? null) : null,
        specialRequests: form.values.specialRequests.trim() || null,
      });
      setOpen(false);
      onSaved(updated);
    });
  };

  return (
    <>
      <Button icon="clock" variant="secondary" onClick={openDialog}>
        Reschedule
      </Button>
      <Modal
        open={open}
        onClose={() => !form.submitting && setOpen(false)}
        title={`Reschedule ${r.bookingRef}`}
        description="The fare stays the same. Times are Philippine time, and the aircraft has to be free at the new time."
      >
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <TextField label="New departure" type="datetime-local" value={form.values.departAt} onValue={(v) => form.set("departAt", v)} error={form.errors.departAt} />
          {r.tripType === "ROUND_TRIP" && (
            <TextField label="New return departure" type="datetime-local" value={form.values.returnAt} onValue={(v) => form.set("returnAt", v)} error={form.errors.returnAt} />
          )}
          <TextAreaField
            label="Special requests"
            optional
            rows={2}
            maxLength={500}
            value={form.values.specialRequests}
            onValue={(v) => form.set("specialRequests", v)}
            error={form.errors.specialRequests}
          />
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <Button icon="undo" variant="secondary" onClick={() => setOpen(false)} disabled={form.submitting}>
              Keep current time
            </Button>
            <Button icon="clock" type="submit" loading={form.submitting}>
              Reschedule
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
