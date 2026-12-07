"use client";

import { useState } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { PaymentForm } from "@/components/payment-form";
import { useToast } from "@/components/toast";
import { Badge, Button, ButtonLink, Container, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, cx } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { MySubscription, SubscriptionTier, Wallet } from "@/lib/types";

/** A typical inter-island jet charter, used to show what each discount is worth. */
const EXAMPLE_FARE = 250_000;

export default function MembershipPage() {
  const auth = useAuth();
  const toast = useToast();
  const isCustomer = auth.status === "ready" && auth.profile?.role === "CUSTOMER";
  const tiers = useApi<SubscriptionTier[]>("/api/subscription-tiers", undefined, { auth: false });
  const mine = useApi<MySubscription>(isCustomer ? "/api/subscription-tiers/mine" : null);
  const wallet = useApi<Wallet>(isCustomer ? "/api/wallets/mine" : null, { take: 1 });
  const [buying, setBuying] = useState<SubscriptionTier | null>(null);

  const current = mine.data?.currentTier;
  const list = tiers.data ?? [];

  const afterChange = async (message: string) => {
    mine.reload();
    wallet.reload();
    await auth.refresh();
    toast.show(message);
  };

  const action = (t: SubscriptionTier) => {
    if (auth.status === "loading") return null;
    if (!auth.session || auth.status === "signed_out")
      return (
        <ButtonLink href="/login?next=/membership" size="sm" variant={t.monthlyFee > 0 ? "primary" : "secondary"}>
          Sign in to join
        </ButtonLink>
      );
    if (!isCustomer || !mine.data) return null;
    const isCurrent = current?.id === t.id;
    if (t.monthlyFee === 0)
      return isCurrent ? null : (
        <ConfirmButton
          label={`Switch to ${t.name}`}
          variant="secondary"
          tone="primary"
          title={`Switch to ${t.name}?`}
          body={
            <p>
              Your {current?.name} discount and points bonus stop straight away. The rest of this month&apos;s fee isn&apos;t refunded.
            </p>
          }
          confirmLabel={`Switch to ${t.name}`}
          onConfirm={async () => {
            await api.post<MySubscription>(`/api/subscription-tiers/${t.id}/subscribe`);
            await afterChange(`You're on ${t.name} now.`);
          }}
        />
      );
    return (
      <Button size="sm" variant={isCurrent ? "secondary" : "primary"} onClick={() => setBuying(t)}>
        {isCurrent ? "Add another month" : `Join for ${peso(t.monthlyFee)}`}
      </Button>
    );
  };

  return (
    <Container>
      <PageTitle title="Membership" />
      <PageHeader
        title="Membership"
        description="A membership takes a share off every charter fare you book and multiplies the points you earn. It lasts a month at a time and doesn't renew on its own."
      />

      {isCustomer && current && (
        <Notice tone="ok" className="mb-8" title={`You're a ${current.name} member`}>
          {mine.data?.isPaidTierActive && mine.data.expiresAt
            ? `Your ${current.discountPercent}% discount and ${current.pointsMultiplier}× points apply to bookings made until ${date(mine.data.expiresAt)}. Add another month before then to keep them.`
            : "You pay the standard fare and earn the standard points. Join a paid tier to save on every booking."}
        </Notice>
      )}
      {auth.status === "ready" && auth.profile && auth.profile.role !== "CUSTOMER" && (
        <Notice tone="info" className="mb-8">
          Memberships are for customer accounts. You&apos;re signed in as an {auth.profile.role === "OWNER" ? "aircraft owner" : "administrator"}.
        </Notice>
      )}

      {tiers.error ? (
        <ErrorBlock message={tiers.error.message} onRetry={tiers.reload} />
      ) : !tiers.data ? (
        <LoadingBlock lines={6} />
      ) : (
        <div className="overflow-x-auto rounded-panel border border-rule bg-surface">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <caption className="sr-only">Membership tiers compared</caption>
            <thead>
              <tr className="text-left text-[0.75rem] text-ink-3">
                <th scope="col" className="border-b border-rule px-5 py-3 font-bold">
                  Membership
                </th>
                <th scope="col" className="border-b border-rule px-4 py-3 text-right font-bold">
                  Monthly fee
                </th>
                <th scope="col" className="border-b border-rule px-4 py-3 text-right font-bold">
                  Off every fare
                </th>
                <th scope="col" className="border-b border-rule px-4 py-3 text-right font-bold">
                  Points earned
                </th>
                <th scope="col" className="border-b border-rule px-4 py-3 text-right font-bold">
                  Saved on a {peso(EXAMPLE_FARE)} charter
                </th>
                <th scope="col" className="border-b border-rule px-5 py-3">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((t) => {
                const isCurrent = current?.id === t.id;
                return (
                  <tr key={t.id} className={cx("border-l-4", isCurrent ? "border-l-magenta bg-magenta-tint/40" : "border-l-transparent")}>
                    <th scope="row" className="border-b border-rule/70 px-5 py-5 text-left align-top font-normal">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semiwide text-lg font-extrabold">{t.name}</span>
                        {isCurrent && <Badge tone="accent">Your membership</Badge>}
                      </span>
                      {t.description && <span className="mt-1 block max-w-sm text-ink-2">{t.description}</span>}
                    </th>
                    <td className="border-b border-rule/70 px-4 py-5 text-right align-top">
                      <span className="font-semiwide text-lg font-bold tnum">{t.monthlyFee > 0 ? peso(t.monthlyFee) : "Free"}</span>
                    </td>
                    <td className="border-b border-rule/70 px-4 py-5 text-right align-top tnum">{t.discountPercent > 0 ? `${t.discountPercent}%` : "None"}</td>
                    <td className="border-b border-rule/70 px-4 py-5 text-right align-top tnum">{t.pointsMultiplier === 1 ? "Standard" : `${t.pointsMultiplier}×`}</td>
                    <td className="border-b border-rule/70 px-4 py-5 text-right align-top tnum">
                      {t.discountPercent > 0 ? peso((EXAMPLE_FARE * t.discountPercent) / 100) : "None"}
                    </td>
                    <td className="border-b border-rule/70 px-5 py-5 text-right align-top">{action(t)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 max-w-2xl text-[0.8125rem] text-ink-3">
        The discount applies to the charter fare, not to passenger insurance. It&apos;s worked out when you book, so a booking keeps its price if your membership ends
        before the flight.
      </p>

      <Modal
        open={buying !== null}
        onClose={() => setBuying(null)}
        title={buying ? `${buying.name} membership` : ""}
        description={buying ? `${peso(buying.monthlyFee)} for one month: ${buying.discountPercent}% off every fare and ${buying.pointsMultiplier}× points.` : undefined}
        size="md"
      >
        {buying && (
          <PaymentForm
            purpose="SUBSCRIPTION"
            subscriptionTierId={buying.id}
            amount={buying.monthlyFee}
            walletBalance={wallet.data?.balance}
            onPaid={(result) => {
              const name = result.subscriptionTierName ?? buying.name;
              setBuying(null);
              void afterChange(
                result.subscriptionExpiresAt ? `You're a ${name} member until ${date(result.subscriptionExpiresAt)}.` : `You're a ${name} member now.`,
              );
            }}
          />
        )}
      </Modal>
    </Container>
  );
}
