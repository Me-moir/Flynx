"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import {
  Button,
  DataTable,
  ErrorBlock,
  FormError,
  LoadingBlock,
  PageHeader,
  PageTitle,
  Pager,
  Panel,
  SearchInput,
  TextField,
  Toolbar,
  cx,
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, peso, signedPeso } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { walletTxType } from "@/lib/labels";
import type { AdminWallet, Paged, Wallet, WalletTransaction } from "@/lib/types";

/** Customers' FLYNX wallets (FR-24, FR-39): balances, history, and manual corrections. */
export default function AdminWalletsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminWallet | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<AdminWallet>>("/api/wallets", { search: q, page, pageSize: 25 });
  const rows = list.data ?? list.previous;

  const columns: Column<AdminWallet>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (w) => (
        <div>
          <p className="font-bold">{w.customerName}</p>
          <p className="text-[0.8125rem] text-ink-3">{w.email}</p>
        </div>
      ),
    },
    { key: "balance", header: "Balance", align: "right", cell: (w) => <span className="font-bold tnum">{peso(w.balance, { cents: true })}</span> },
    { key: "count", header: "Transactions", align: "right", cell: (w) => <span className="tnum">{w.transactionCount}</span> },
    { key: "updated", header: "Last change", cell: (w) => <span className="whitespace-nowrap text-ink-2">{dateTime(w.updatedAt)}</span> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (w) => (
        <Button size="sm" variant="ghost" onClick={() => setOpen(w)} aria-label={`Open ${w.customerName}'s wallet`}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageTitle title="Wallets" />
      <PageHeader
        title="Wallets"
        description="Prepaid balances customers top up and spend on flights and memberships. Highest balances first."
      />
      <Panel flush>
        <Toolbar>
          <SearchInput
            value={search}
            onValue={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Customer name or email"
          />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Wallets" rows={rows?.items} columns={columns} rowKey={(w) => w.id} loading={list.loading} empty="No wallets match." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      {open && <WalletDialog key={open.id} summary={open} onClose={() => setOpen(null)} onAdjusted={list.reload} />}
    </>
  );
}

const txColumns: Column<WalletTransaction>[] = [
  { key: "when", header: "When", cell: (t) => <span className="whitespace-nowrap text-ink-2">{dateTime(t.createdAt)}</span> },
  {
    key: "what",
    header: "What",
    cell: (t) => (
      <div>
        <p className="font-bold">{walletTxType[t.type]}</p>
        <p className="text-[0.8125rem] text-ink-3">{t.description}</p>
      </div>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    align: "right",
    cell: (t) => <span className={cx("font-bold tnum", t.amount > 0 && "text-ok")}>{signedPeso(t.amount)}</span>,
  },
  { key: "after", header: "Balance after", align: "right", cell: (t) => <span className="text-ink-2 tnum">{peso(t.balanceAfter, { cents: true })}</span> },
];

function WalletDialog({ summary, onClose, onAdjusted }: { summary: AdminWallet; onClose: () => void; onAdjusted: () => void }) {
  const toast = useToast();
  const wallet = useApi<Wallet>(`/api/wallets/${summary.id}`, { take: 100 });
  const form = useForm({ direction: "credit" as "credit" | "debit", amount: "", reason: "" });
  const v = form.values;
  const balance = wallet.data?.balance ?? summary.balance;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const value = Number(v.amount);
      const amount = v.amount.trim() === "" || !Number.isFinite(value) ? null : v.direction === "credit" ? value : -value;
      const next = await api.post<Wallet>(`/api/wallets/${summary.id}/adjust`, { amount, reason: v.reason.trim() || null });
      wallet.setData(next);
      form.setValues({ direction: v.direction, amount: "", reason: "" });
      toast.show(`${summary.customerName}'s wallet ${amount && amount > 0 ? "credited" : "debited"}. New balance ${peso(next.balance, { cents: true })}.`);
      onAdjusted();
    });
  };

  return (
    <Modal open onClose={() => !form.submitting && onClose()} title={`${summary.customerName}'s wallet`} description={summary.email} size="lg">
      <div className="space-y-6">
        <p className="font-semiwide text-[2rem] font-bold leading-none">
          {peso(balance, { cents: true })}
          <span className="ml-2 align-middle text-sm font-normal text-ink-3">balance</span>
        </p>

        <form onSubmit={submit} noValidate className="space-y-3 rounded-[var(--radius-panel)] border border-rule p-4">
          <h3 className="font-bold">Adjust the balance</h3>
          <p className="text-sm text-ink-2">For goodwill credits and corrections. The customer sees the reason in their wallet activity.</p>
          <FormError message={form.formError} />
          <div className="grid gap-4 sm:grid-cols-[auto_10rem_1fr] sm:items-start">
            <fieldset>
              <legend className="mb-1.5 text-[0.8125rem] font-bold">Direction</legend>
              <div className="flex h-10 overflow-hidden rounded-[var(--radius-control)] border border-rule-strong">
                {(["credit", "debit"] as const).map((d) => (
                  <label
                    key={d}
                    className={cx(
                      "flex cursor-pointer items-center px-3.5 text-sm font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/30",
                      v.direction === d ? "bg-ink text-white" : "bg-surface text-ink-2 hover:bg-paper",
                    )}
                  >
                    <input type="radio" name="direction" value={d} checked={v.direction === d} onChange={() => form.set("direction", d)} className="sr-only" />
                    {d === "credit" ? "Add money" : "Take money"}
                  </label>
                ))}
              </div>
            </fieldset>
            <TextField label="Amount (₱)" inputMode="decimal" value={v.amount} onValue={(x) => form.set("amount", x)} error={form.errors.amount} placeholder="500" />
            <TextField label="Reason" value={v.reason} onValue={(x) => form.set("reason", x)} error={form.errors.reason} placeholder="Goodwill credit for the delayed departure" />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={form.submitting}>
              {v.direction === "credit" ? "Add to wallet" : "Take from wallet"}
            </Button>
          </div>
        </form>

        <section>
          <h3 className="mb-2 font-bold">Activity</h3>
          {wallet.error ? (
            <ErrorBlock message={wallet.error.message} onRetry={wallet.reload} />
          ) : !wallet.data ? (
            <LoadingBlock lines={4} />
          ) : (
            <DataTable caption="Wallet activity" rows={wallet.data.transactions} columns={txColumns} rowKey={(t) => t.id} empty="No activity yet." />
          )}
        </section>
      </div>
    </Modal>
  );
}
