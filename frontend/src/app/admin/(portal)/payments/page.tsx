"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  DataTable,
  DateRange,
  ErrorBlock,
  Facts,
  FilterSelect,
  FormError,
  LoadingBlock,
  Notice,
  PageHeader,
  PageTitle,
  Pager,
  Panel,
  SearchInput,
  TextAreaField,
  Toolbar,
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, peso } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { options, paymentMethod, paymentPurpose, paymentStatus, reservationStatus } from "@/lib/labels";
import type { Paged, Payment, PaymentStatus, Reservation } from "@/lib/types";

export default function AdminPaymentsPage() {
  return (
    <>
      <PageTitle title="Payments" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <Payments />
      </Suspense>
    </>
  );
}

const remaining = (p: Payment) => p.amount - (p.refundAmount ?? 0);

function Payments() {
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [purpose, setPurpose] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Payment | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<Payment>>("/api/payments", { status, purpose, method, from, to, search: q, page, pageSize: 25 });
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<Payment>[] = [
    {
      key: "date",
      header: "Date",
      cell: (p) => <span className="whitespace-nowrap text-ink-2">{dateTime(p.createdAt)}</span>,
    },
    {
      key: "ref",
      header: "Reference",
      cell: (p) => <span className="code whitespace-nowrap text-[0.8125rem]">{p.gatewayRef ?? "None"}</span>,
    },
    { key: "customer", header: "Customer", cell: (p) => <span className="block min-w-30 font-semibold">{p.customerName}</span> },
    {
      key: "for",
      header: "For",
      cell: (p) => (
        <div>
          <p className="whitespace-nowrap">{paymentPurpose[p.purpose]}</p>
          {p.reservationId && p.bookingRef && (
            <Link href={`/admin/reservations/${p.reservationId}`} className="code text-[0.8125rem] text-blue hover:underline">
              {p.bookingRef}
            </Link>
          )}
        </div>
      ),
    },
    {
      key: "method",
      header: "Paid with",
      cell: (p) => (
        <div>
          <p>{paymentMethod[p.method]}</p>
          {p.methodDetail && p.method !== "WALLET" && <p className="text-[0.8125rem] text-ink-3">{p.methodDetail}</p>}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (p) => (
        <div>
          <p className="font-semibold">{peso(p.amount)}</p>
          {(p.refundAmount ?? 0) > 0 && <p className="text-[0.8125rem] text-ink-3">{peso(p.refundAmount)} refunded</p>}
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (p) => <Badge tone={paymentStatus[p.status].tone}>{paymentStatus[p.status].label}</Badge> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (p) => (
        <Button icon="eye" size="sm" variant="ghost" onClick={() => setOpen(p)} aria-label={`Open payment ${p.gatewayRef ?? ""}`}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every payment taken through the FLYNX sandbox gateway: flight bookings, wallet top-ups and memberships."
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Reference, customer or booking" className="w-full sm:w-72" />
          <FilterSelect label="Status" allLabel="Any status" value={status} onValue={filter(setStatus)} options={options(paymentStatus)} />
          <FilterSelect label="Purpose" allLabel="Anything" value={purpose} onValue={filter(setPurpose)} options={options(paymentPurpose)} />
          <FilterSelect label="Paid with" allLabel="Any method" value={method} onValue={filter(setMethod)} options={options(paymentMethod)} />
          <DateRange label="Made from" from={from} to={to} onFrom={filter(setFrom)} onTo={filter(setTo)} />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Payments" rows={rows?.items} columns={columns} rowKey={(p) => p.id} loading={list.loading} empty="No payments match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      <PaymentDialog
        key={open?.id ?? "closed"}
        payment={open}
        onClose={() => setOpen(null)}
        onChanged={(next) => {
          if (next) setOpen(next);
          else setOpen(null);
          list.reload();
        }}
      />
    </>
  );
}

/** One payment's details, and what an admin can do with it in its current state (FR-16, FR-23). */
function PaymentDialog({ payment, onClose, onChanged }: { payment: Payment | null; onClose: () => void; onChanged: (p: Payment | null) => void }) {
  const toast = useToast();
  const booking = useApi<Reservation>(payment?.reservationId ? `/api/reservations/${payment.reservationId}` : null);
  const form = useForm({ note: "", reason: "" });
  const [action, setAction] = useState<"PAID" | "FAILED" | "refund" | null>(null);
  if (!payment) return <Modal open={false} onClose={onClose} title="" />;
  const p = payment;
  const left = remaining(p);
  const canRefund = (p.status === "PAID" || p.status === "REFUNDED") && left > 0;
  const bookingActive = booking.data && (booking.data.status === "CONFIRMED" || booking.data.status === "PENDING");
  const backTo = p.method === "WALLET" ? "their FLYNX wallet" : (p.methodDetail ?? paymentMethod[p.method]);

  const setStatus = (status: PaymentStatus) => (e?: FormEvent) => {
    e?.preventDefault();
    setAction(status === "PAID" ? "PAID" : "FAILED");
    void form.submit(async () => {
      const saved = await api.put<Payment>(`/api/payments/${p.id}/status`, { status, note: form.values.note.trim() || null });
      toast.show(status === "PAID" ? "Payment marked as paid." : "Payment marked as failed.");
      onChanged(saved);
    });
  };

  const refund = (e: FormEvent) => {
    e.preventDefault();
    setAction("refund");
    void form.submit(async () => {
      const saved = await api.post<Payment>(`/api/payments/${p.id}/refund`, { reason: form.values.reason.trim() || null });
      toast.show(`${peso(left)} refunded to ${backTo}.`);
      onChanged(saved);
    });
  };

  const refundEffect =
    p.purpose === "RESERVATION"
      ? bookingActive
        ? `This cancels booking ${p.bookingRef} and refunds the customer in full, to ${backTo}.`
        : `The booking stays as it is. ${peso(left)} goes back to ${backTo}.`
      : p.purpose === "WALLET_TOPUP"
        ? `${peso(left)} comes back out of the customer's FLYNX wallet and goes to ${backTo}. This fails if they've already spent it.`
        : `${peso(left)} goes back to ${backTo}, and the membership ends today.`;

  return (
    <Modal open onClose={() => !form.submitting && onClose()} title={`Payment ${p.gatewayRef ?? ""}`} description={p.description ?? undefined} size="lg">
      <div className="space-y-5">
        <Facts
          items={[
            ["Status", <Badge key="s" tone={paymentStatus[p.status].tone}>{paymentStatus[p.status].label}</Badge>],
            ["Customer", p.customerName],
            [
              "For",
              <span key="f">
                {paymentPurpose[p.purpose]}
                {p.reservationId && p.bookingRef && (
                  <>
                    {" "}
                    <Link href={`/admin/reservations/${p.reservationId}`} className="code font-semibold text-blue hover:underline">
                      {p.bookingRef}
                    </Link>
                    {booking.data && <span className="text-ink-3"> ({reservationStatus[booking.data.status].label.toLowerCase()})</span>}
                  </>
                )}
              </span>,
            ],
            ["Paid with", `${paymentMethod[p.method]}${p.methodDetail && p.method !== "WALLET" ? `, ${p.methodDetail}` : ""}`],
            ["Amount", <b key="a">{peso(p.amount, { cents: true })}</b>],
            ...((p.refundAmount ?? 0) > 0 ? ([["Refunded", `${peso(p.refundAmount, { cents: true })} on ${dateTime(p.refundedAt)}`]] as [string, string][]) : []),
            ["Made", dateTime(p.createdAt)],
            ...(p.paidAt ? ([["Paid", dateTime(p.paidAt)]] as [string, string][]) : []),
            ...(p.failureReason ? ([["Why it failed", p.failureReason]] as [string, string][]) : []),
          ]}
        />

        <FormError message={form.formError} />

        {p.status === "PENDING" && (
          <form onSubmit={setStatus("PAID")} noValidate className="space-y-3 border-t border-rule pt-5">
            <h3 className="font-semibold">Settle this payment by hand</h3>
            <p className="text-sm text-ink-2">
              Use this when the gateway&apos;s answer never reached FLYNX.
              {p.purpose === "RESERVATION" && " Marking a booking payment as paid confirms the booking."}
              {p.purpose === "WALLET_TOPUP" && " Marking a top-up as paid adds the money to the customer's wallet."}
              {p.purpose === "SUBSCRIPTION" && " Marking a membership payment as paid starts the membership."}
            </p>
            <TextAreaField label="Note" optional value={form.values.note} onValue={(v) => form.set("note", v)} error={form.errors.note ?? form.errors.status} rows={2} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button icon="x" variant="danger" onClick={() => setStatus("FAILED")()} loading={form.submitting && action === "FAILED"} disabled={form.submitting}>
                Mark as failed
              </Button>
              <Button icon="check" type="submit" loading={form.submitting && action === "PAID"} disabled={form.submitting}>
                Mark as paid
              </Button>
            </div>
          </form>
        )}

        {canRefund && (
          <form onSubmit={refund} noValidate className="space-y-3 border-t border-rule pt-5">
            <h3 className="font-semibold">Refund {peso(left, { cents: true })}</h3>
            {booking.loading && p.purpose === "RESERVATION" ? (
              <LoadingBlock lines={1} />
            ) : (
              <Notice tone={p.purpose === "RESERVATION" && bookingActive ? "warn" : "info"}>{refundEffect}</Notice>
            )}
            <TextAreaField
              label="Reason"
              value={form.values.reason}
              onValue={(v) => form.set("reason", v)}
              error={form.errors.reason}
              hint={p.purpose === "RESERVATION" && bookingActive ? "Kept in the audit log and shown on the cancelled booking." : "Kept in the audit log."}
              rows={2}
            />
            <div className="flex justify-end">
              <Button icon="refund" type="submit" variant="dark" className="bg-danger! hover:bg-danger/90!" loading={form.submitting && action === "refund"} disabled={form.submitting}>
                Refund {peso(left)}
              </Button>
            </div>
          </form>
        )}

        {p.status === "FAILED" && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5">
            <p className="text-sm text-ink-2">Failed payments can be deleted. Paid and refunded ones are kept for the accounts.</p>
            <ConfirmButton
              label="Delete payment"
              icon="trash"
              title="Delete this failed payment?"
              body={<p>It disappears from the payment list and reports. The deletion is recorded in the audit log.</p>}
              confirmLabel="Delete payment"
              onConfirm={async () => {
                await api.del(`/api/payments/${p.id}`);
                toast.show("Payment deleted.");
                onChanged(null);
              }}
            />
          </div>
        )}

        {p.status !== "PENDING" && !canRefund && p.status !== "FAILED" && (
          <p className="border-t border-rule pt-5 text-sm text-ink-3">This payment has been refunded in full. Nothing more can be done with it.</p>
        )}
      </div>
    </Modal>
  );
}
