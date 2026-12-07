"use client";

import Link from "next/link";
import { PaymentForm } from "@/components/payment-form";
import { useToast } from "@/components/toast";
import { Container, DataTable, ErrorBlock, PageHeader, PageTitle, Panel, cx, type Column } from "@/components/ui";
import { dateTime, peso, signedPeso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { walletTxType } from "@/lib/labels";
import type { Wallet, WalletTransaction } from "@/lib/types";

const columns: Column<WalletTransaction>[] = [
  { key: "date", header: "Date", cell: (t) => <span className="whitespace-nowrap tnum">{dateTime(t.createdAt)}</span> },
  {
    key: "what",
    header: "Details",
    cell: (t) => (
      <div className="min-w-[14rem]">
        <p className="font-bold">{walletTxType[t.type]}</p>
        <p className="text-ink-2">
          {t.description}
          {t.bookingRef && t.reservationId && (
            <>
              {" "}
              <Link href={`/trips/${t.reservationId}`} className="code text-blue hover:underline">
                {t.bookingRef}
              </Link>
            </>
          )}
        </p>
      </div>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    align: "right",
    cell: (t) => <span className={cx("whitespace-nowrap font-bold tnum", t.amount > 0 ? "text-ok" : "text-ink")}>{signedPeso(t.amount)}</span>,
  },
  { key: "balance", header: "Balance", align: "right", cell: (t) => <span className="whitespace-nowrap tnum text-ink-2">{peso(t.balanceAfter)}</span> },
];

export default function WalletPage() {
  const wallet = useApi<Wallet>("/api/wallets/mine", { take: 100 });
  const toast = useToast();
  const w = wallet.data;

  return (
    <Container>
      <PageTitle title="Wallet" />
      <PageHeader
        title="Wallet"
        description="Keep a balance for flights and membership. Refunds for cancelled bookings and points you redeem also land here."
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-panel border border-rule bg-surface px-6 py-5">
            <div>
              <p className="text-[0.8125rem] text-ink-3">Available balance</p>
              <p className="font-wide text-[2.5rem] font-black leading-tight tnum">{w ? peso(w.balance) : "…"}</p>
            </div>
            {w && <p className="text-[0.8125rem] text-ink-3">Updated {dateTime(w.updatedAt)}</p>}
          </div>
          <Panel title="Activity" description="Your last 100 wallet movements, newest first." flush>
            {wallet.error ? (
              <div className="p-5">
                <ErrorBlock message={wallet.error.message} onRetry={wallet.reload} />
              </div>
            ) : (
              <DataTable
                caption="Wallet activity"
                rows={w?.transactions}
                columns={columns}
                rowKey={(t) => t.id}
                loading={wallet.loading}
                empty="No activity yet. Top up to start paying for flights from your wallet."
              />
            )}
          </Panel>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel title="Top up" description="Money you add can be spent on any booking or membership.">
            <PaymentForm
              purpose="WALLET_TOPUP"
              onPaid={(result) => {
                toast.show(`Added ${peso(result.payment.amount)} to your wallet.`);
                wallet.reload();
              }}
            />
          </Panel>
        </aside>
      </div>
    </Container>
  );
}
