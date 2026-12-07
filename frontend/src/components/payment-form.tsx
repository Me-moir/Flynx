"use client";

import { Bitcoin, ChevronRight, CreditCard, Landmark, Smartphone, Wallet as WalletIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { api, toApiError } from "@/lib/api";
import { peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { CheckoutResult, PaymentMethod, PaymentPurpose, SandboxInfo } from "@/lib/types";
import { Button, FormError, Notice, SelectField, TextField, cx } from "./ui";

const BANKS = ["BDO Unibank", "BPI", "Metrobank", "Land Bank of the Philippines", "Security Bank", "UnionBank", "PNB", "RCBC", "China Bank", "EastWest Bank"];

const methodMeta: Record<PaymentMethod, { label: string; icon: ReactNode }> = {
  CARD: { label: "Card", icon: <CreditCard className="size-4" aria-hidden /> },
  EWALLET: { label: "GCash, Maya or GrabPay", icon: <Smartphone className="size-4" aria-hidden /> },
  BANK_TRANSFER: { label: "Bank transfer", icon: <Landmark className="size-4" aria-hidden /> },
  CRYPTO: { label: "Crypto", icon: <Bitcoin className="size-4" aria-hidden /> },
  WALLET: { label: "FLYNX wallet", icon: <WalletIcon className="size-4" aria-hidden /> },
};

/**
 * Checkout through the sandbox payment gateway (or the FLYNX wallet).
 * Card numbers and CVCs go to the API once and are never stored; only the brand and last four digits are kept.
 */
export function PaymentForm({
  purpose,
  amount,
  reservationId,
  subscriptionTierId,
  walletBalance,
  allowWallet = true,
  submitLabel,
  onPaid,
}: {
  purpose: PaymentPurpose;
  /** Amount to charge; for top-ups this is ignored in favour of the amount field. */
  amount?: number;
  reservationId?: string;
  subscriptionTierId?: string;
  walletBalance?: number;
  allowWallet?: boolean;
  submitLabel?: string;
  onPaid: (result: CheckoutResult) => void;
}) {
  const methods: PaymentMethod[] = ["CARD", "EWALLET", "BANK_TRANSFER", "CRYPTO", ...(allowWallet && purpose !== "WALLET_TOPUP" ? (["WALLET"] as const) : [])];
  const [method, setMethod] = useState<PaymentMethod>("CARD");
  const [topUp, setTopUp] = useState("5000");
  const [card, setCard] = useState({ holderName: "", number: "", expMonth: "", expYear: "", cvc: "" });
  const [ewallet, setEwallet] = useState({ provider: "GCASH", mobileNo: "", accountName: "" });
  const [bank, setBank] = useState({ bankName: "", accountName: "", accountNumber: "" });
  const [crypto, setCrypto] = useState({ network: "USDT_TRC20", walletAddress: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [declined, setDeclined] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sandbox = useApi<SandboxInfo>("/api/payments/sandbox-info", undefined, { auth: false });

  const thisYear = new Date().getFullYear();
  const charge = purpose === "WALLET_TOPUP" ? Number(topUp) || 0 : (amount ?? 0);
  const walletShort = method === "WALLET" && walletBalance !== undefined && walletBalance < charge;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage(null);
    setDeclined(null);
    const num = (v: string) => (v === "" ? null : Number(v));
    const body: Record<string, unknown> = { purpose, method, reservationId, subscriptionTierId };
    if (purpose === "WALLET_TOPUP") body.amount = num(topUp);
    if (method === "CARD") body.card = { ...card, number: card.number.replace(/\s+/g, ""), expMonth: num(card.expMonth), expYear: num(card.expYear) };
    if (method === "EWALLET") body.ewallet = ewallet;
    if (method === "BANK_TRANSFER") body.bank = bank;
    if (method === "CRYPTO") body.crypto = crypto;
    try {
      const result = await api.post<CheckoutResult>("/api/payments/checkout", body);
      if (result.success) onPaid(result);
      else setDeclined(result.message);
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors(apiErr.fieldErrors);
      setMessage(apiErr.hasFieldErrors ? "Please correct the highlighted fields." : apiErr.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormError message={message} />
      {declined && (
        <Notice tone="danger" title="Payment declined">
          {declined} Nothing was charged. Try another card or payment method.
        </Notice>
      )}

      {purpose === "WALLET_TOPUP" && (
        <div className="space-y-2">
          <TextField
            label="Amount to add"
            type="number"
            inputMode="decimal"
            min={100}
            step={100}
            value={topUp}
            onValue={setTopUp}
            error={errors.amount}
            hint="From ₱100 to ₱1,000,000."
          />
          <div className="flex flex-wrap gap-2">
            {[2000, 5000, 20000, 50000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setTopUp(String(v))}
                className={cx(
                  "rounded-full border px-3 py-1 text-[0.8125rem] font-semibold",
                  topUp === String(v) ? "border-transparent bg-ink text-paper" : "border-rule-strong bg-field text-ink-2 hover:border-ink-3",
                )}
              >
                {peso(v)}
              </button>
            ))}
          </div>
        </div>
      )}

      <fieldset>
        <legend className="mb-2 text-[0.8125rem] font-semibold">Pay with</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {methods.map((m) => (
            <label
              key={m}
              className={cx(
                "flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue",
                method === m ? "border-blue/60 bg-blue-tint text-ink" : "border-rule-strong bg-field text-ink-2 hover:border-ink-3",
              )}
            >
              <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="accent-accent" />
              {methodMeta[m].icon}
              {methodMeta[m].label}
              {m === "WALLET" && walletBalance !== undefined && <span className="ml-auto font-normal text-ink-3">{peso(walletBalance)}</span>}
            </label>
          ))}
        </div>
        {errors.method && <p className="mt-1.5 text-[0.8125rem] text-danger">{errors.method}</p>}
      </fieldset>

      {method === "CARD" && (
        <div className="grid gap-4 sm:grid-cols-6">
          <TextField
            className="sm:col-span-6"
            label="Name on card"
            autoComplete="cc-name"
            value={card.holderName}
            onValue={(v) => setCard({ ...card, holderName: v })}
            error={errors["card.holderName"] ?? errors.card}
          />
          <TextField
            className="sm:col-span-6"
            label="Card number"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            value={card.number}
            onValue={(v) => setCard({ ...card, number: v.replace(/[^\d ]/g, "").slice(0, 23) })}
            error={errors["card.number"]}
          />
          <SelectField
            className="sm:col-span-2"
            label="Expiry month"
            autoComplete="cc-exp-month"
            value={card.expMonth}
            onValue={(v) => setCard({ ...card, expMonth: v })}
            placeholder="Month"
            options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1).padStart(2, "0") }))}
            error={errors["card.expMonth"]}
          />
          <SelectField
            className="sm:col-span-2"
            label="Expiry year"
            autoComplete="cc-exp-year"
            value={card.expYear}
            onValue={(v) => setCard({ ...card, expYear: v })}
            placeholder="Year"
            options={Array.from({ length: 11 }, (_, i) => ({ value: String(thisYear + i - 1), label: String(thisYear + i - 1) }))}
            error={errors["card.expYear"]}
          />
          <TextField
            className="sm:col-span-2"
            label="CVC"
            inputMode="numeric"
            autoComplete="cc-csc"
            maxLength={4}
            value={card.cvc}
            onValue={(v) => setCard({ ...card, cvc: v.replace(/\D/g, "") })}
            error={errors["card.cvc"]}
          />
        </div>
      )}

      {method === "EWALLET" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="E-wallet"
            value={ewallet.provider}
            onValue={(v) => setEwallet({ ...ewallet, provider: v })}
            options={[
              { value: "GCASH", label: "GCash" },
              { value: "MAYA", label: "Maya" },
              { value: "GRABPAY", label: "GrabPay" },
            ]}
            error={errors["ewallet.provider"] ?? errors.ewallet}
          />
          <TextField
            label="Mobile number"
            inputMode="tel"
            placeholder="09171234567"
            value={ewallet.mobileNo}
            onValue={(v) => setEwallet({ ...ewallet, mobileNo: v.trim() })}
            error={errors["ewallet.mobileNo"]}
          />
          <TextField
            className="sm:col-span-2"
            label="Account name"
            value={ewallet.accountName}
            onValue={(v) => setEwallet({ ...ewallet, accountName: v })}
            error={errors["ewallet.accountName"]}
          />
        </div>
      )}

      {method === "BANK_TRANSFER" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Bank"
            value={bank.bankName}
            onValue={(v) => setBank({ ...bank, bankName: v })}
            placeholder="Choose your bank"
            options={BANKS.map((b) => ({ value: b, label: b }))}
            error={errors["bank.bankName"] ?? errors.bank}
          />
          <TextField
            label="Account number"
            inputMode="numeric"
            value={bank.accountNumber}
            onValue={(v) => setBank({ ...bank, accountNumber: v.replace(/\D/g, "") })}
            error={errors["bank.accountNumber"]}
          />
          <TextField
            className="sm:col-span-2"
            label="Account name"
            value={bank.accountName}
            onValue={(v) => setBank({ ...bank, accountName: v })}
            error={errors["bank.accountName"]}
          />
        </div>
      )}

      {method === "CRYPTO" && (
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <SelectField
            label="Network"
            value={crypto.network}
            onValue={(v) => setCrypto({ ...crypto, network: v })}
            options={[
              { value: "USDT_TRC20", label: "USDT (TRC-20)" },
              { value: "USDC_ERC20", label: "USDC (ERC-20)" },
              { value: "BTC", label: "Bitcoin" },
              { value: "ETH", label: "Ether" },
            ]}
            error={errors["crypto.network"] ?? errors.crypto}
          />
          <TextField
            label="Your wallet address"
            autoComplete="off"
            value={crypto.walletAddress}
            onValue={(v) => setCrypto({ ...crypto, walletAddress: v.trim() })}
            error={errors["crypto.walletAddress"]}
          />
        </div>
      )}

      {method === "WALLET" && (
        <Notice tone={walletShort ? "warn" : "info"} title={walletShort ? "Not enough in your wallet" : "Pay from your FLYNX wallet"}>
          {walletShort
            ? `Your balance is ${peso(walletBalance)}. Top up your wallet or choose another method.`
            : `${peso(charge)} will be deducted from your balance of ${peso(walletBalance)}.`}
        </Notice>
      )}

      {errors.reservationId && <p className="text-[0.8125rem] text-danger">{errors.reservationId}</p>}
      {errors.subscriptionTierId && <p className="text-[0.8125rem] text-danger">{errors.subscriptionTierId}</p>}

      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={walletShort}>
        {submitLabel ?? (purpose === "WALLET_TOPUP" ? `Add ${peso(charge)}` : `Pay ${peso(charge)}`)}
      </Button>

      {method !== "WALLET" && sandbox.data && (
        <details className="group rounded-[18px] border border-rule bg-ink/[0.03] px-4 py-3 text-[0.8125rem] text-ink-2">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 text-ink-3 transition-transform group-open:rotate-90" aria-hidden />
            Sandbox mode: test details you can use
          </summary>
          <ul className="mt-2 space-y-1">
            {sandbox.data.cards.map((c) => (
              <li key={c.number} className="flex flex-wrap justify-between gap-x-4">
                <button type="button" className="code text-blue hover:underline" onClick={() => {
                    setMethod("CARD");
                    setCard({ ...card, number: c.number });
                  }}>
                  {c.number}
                </button>
                <span>
                  {c.brand}, {c.behaviour.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
          <ul className="mt-2 list-disc space-y-0.5 pl-4">
            {sandbox.data.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </details>
      )}
    </form>
  );
}
