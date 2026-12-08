"use client";

import { useState, type FormEvent } from "react";
import { api, toApiError } from "@/lib/api";
import { peso } from "@/lib/format";
import type { CancellationPreview, Reservation } from "@/lib/types";
import { Modal } from "./modal";
import { Button, FormError, LoadingBlock, Notice, TextAreaField, TextField } from "./ui";

/** Shows what a cancellation would refund (FR-23, BR-14), then cancels with a reason. */
export function CancelReservationButton({
  reservation,
  onCancelled,
  label = "Cancel booking",
  size = "md",
}: {
  reservation: Reservation;
  onCancelled: (r: Reservation) => void;
  label?: string;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<CancellationPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openDialog = async () => {
    setOpen(true);
    setPreview(null);
    setLoadError(null);
    setFormError(null);
    setError(undefined);
    try {
      setPreview(await api.get<CancellationPreview>(`/api/reservations/${reservation.id}/cancellation-preview`));
    } catch (e) {
      setLoadError(toApiError(e).message);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    setFormError(null);
    try {
      const updated = await api.post<Reservation>(`/api/reservations/${reservation.id}/cancel`, { reason: reason.trim() || null });
      setOpen(false);
      onCancelled(updated);
    } catch (err) {
      const apiErr = toApiError(err);
      setError(apiErr.fieldErrors.reason);
      setFormError(apiErr.fieldErrors.reason ? null : apiErr.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button icon="x" variant="danger" size={size} onClick={openDialog}>
        {label}
      </Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title={`Cancel booking ${reservation.bookingRef}?`} size="sm">
        {loadError ? (
          <Notice tone="danger">{loadError}</Notice>
        ) : !preview ? (
          <LoadingBlock lines={3} />
        ) : !preview.canCancel ? (
          <Notice tone="warn" title="This booking can't be cancelled online">
            {preview.message}
          </Notice>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <FormError message={formError} />
            <p className="text-sm text-ink-2">{preview.message}</p>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-(--radius-control) border border-rule bg-rule text-sm">
              <div className="bg-surface-solid px-3 py-2.5">
                <dt className="text-[0.75rem] text-ink-3">Refund</dt>
                <dd className="font-semiwide text-lg font-semibold">
                  {peso(preview.refundAmount)} <span className="text-sm font-normal text-ink-3">({preview.refundPercent}%)</span>
                </dd>
              </div>
              <div className="bg-surface-solid px-3 py-2.5">
                <dt className="text-[0.75rem] text-ink-3">Points returned</dt>
                <dd className="font-semiwide text-lg font-semibold">{preview.pointsRestored.toLocaleString("en-PH")}</dd>
              </div>
            </dl>
            <TextAreaField label="Reason for cancelling" rows={2} value={reason} onValue={setReason} error={error} maxLength={255} />
            <div className="flex justify-end gap-2">
              <Button icon="undo" variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
                Keep booking
              </Button>
              <Button type="submit" icon="x" variant="dark" className="bg-danger! hover:bg-danger/90!" loading={busy}>
                Cancel booking
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}

interface PassengerInput {
  fullName: string;
  birthDate: string;
  nationality: string;
  idDocumentNo: string;
}

/** Edit passenger names and special requests before departure (customers and FLYNX staff). */
export function EditDetailsButton({ reservation, onSaved }: { reservation: Reservation; onSaved: (r: Reservation) => void }) {
  const [open, setOpen] = useState(false);
  const [passengers, setPassengers] = useState<PassengerInput[]>([]);
  const [special, setSpecial] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openDialog = () => {
    setPassengers(
      reservation.passengers.map((p) => ({
        fullName: p.fullName,
        birthDate: p.birthDate ?? "",
        nationality: p.nationality ?? "",
        idDocumentNo: p.idDocumentNo ?? "",
      })),
    );
    setSpecial(reservation.specialRequests ?? "");
    setErrors({});
    setFormError(null);
    setOpen(true);
  };

  const set = (i: number, field: keyof PassengerInput, value: string) => setPassengers((list) => list.map((p, idx) => (idx === i ? { ...p, [field]: value } : p)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      const updated = await api.put<Reservation>(`/api/reservations/${reservation.id}/details`, {
        specialRequests: special.trim() || null,
        passengers: passengers.map((p) => ({
          fullName: p.fullName.trim() || null,
          birthDate: p.birthDate || null,
          nationality: p.nationality.trim() || null,
          idDocumentNo: p.idDocumentNo.trim() || null,
        })),
      });
      setOpen(false);
      onSaved(updated);
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors(apiErr.fieldErrors);
      setFormError(apiErr.hasFieldErrors ? (apiErr.fieldErrors.passengers ?? "Please correct the highlighted fields.") : apiErr.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button icon="pencil" variant="secondary" onClick={openDialog}>
        Edit passengers
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title="Passengers and requests"
        description="You can change names and details until departure. The number of passengers stays the same."
        size="lg"
      >
        <form onSubmit={submit} noValidate className="space-y-6">
          <FormError message={formError} />
          {passengers.map((p, i) => (
            <fieldset key={i} className="grid gap-3 border-b border-rule pb-5 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold">Passenger {i + 1}</legend>
              <TextField className="sm:col-span-2" label="Full name" value={p.fullName} onValue={(v) => set(i, "fullName", v)} error={errors[`passengers[${i}].fullName`]} />
              <TextField label="Date of birth" optional type="date" value={p.birthDate} onValue={(v) => set(i, "birthDate", v)} error={errors[`passengers[${i}].birthDate`]} />
              <TextField label="Nationality" optional value={p.nationality} onValue={(v) => set(i, "nationality", v)} error={errors[`passengers[${i}].nationality`]} />
              <TextField
                className="sm:col-span-2"
                label="Passport or ID number"
                optional
                value={p.idDocumentNo}
                onValue={(v) => set(i, "idDocumentNo", v)}
                error={errors[`passengers[${i}].idDocumentNo`]}
              />
            </fieldset>
          ))}
          <TextAreaField label="Special requests" optional rows={3} maxLength={500} value={special} onValue={setSpecial} error={errors.specialRequests} />
          <div className="flex justify-end gap-2">
            <Button icon="x" variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Discard changes
            </Button>
            <Button icon="check" type="submit" loading={busy}>
              Save changes
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
