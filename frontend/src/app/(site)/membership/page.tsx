"use client";

import { useState } from "react";
import { BrandMark } from "@/components/brand";
import { ConfirmButton, Modal } from "@/components/modal";
import { PaymentForm } from "@/components/payment-form";
import { useToast } from "@/components/toast";
import { Badge, Button, ButtonLink, Container, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, cx } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { MySubscription, SubscriptionTier, Wallet } from "@/lib/types";

/** Card colours from the free tier up: slate, silver, gold, then a deep royal blue. */
const CARD_FINISH = [
  "bg-[linear-gradient(135deg,#5e5f62,#2a2b2d)] text-white",
  "bg-[linear-gradient(135deg,#eef2f8,#aab5cb_55%,#7c88a5)] text-[#141c33]",
  "bg-[linear-gradient(135deg,#ffe4b8,#e6a95c_50%,#b5742e)] text-[#2a1a06]",
  "bg-[linear-gradient(135deg,#061651,#153371_50%,#3e77b6)] text-white",
];

/** The membership as a card in your wallet: tier name, the FLYNX mark and a sheen. */
function MemberCard({ name, level }: { name: string; level: number }) {
  return (
    <div className={cx("relative aspect-1.75/1 overflow-hidden rounded-panel p-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]", CARD_FINISH[Math.min(level, CARD_FINISH.length - 1)])}>
      <span aria-hidden className="absolute -right-10 -top-16 size-48 rounded-full bg-white/15 blur-2xl" />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgb(255_255_255/0.22)_48%,transparent_60%)]" />
      <div className="relative flex h-full flex-col justify-between">
        <span className="flex items-center gap-1.5 font-wide text-[0.8rem] font-[620] tracking-[0.16em] opacity-85">
          <BrandMark mono className="size-5" />
          FLYNX
        </span>
        <span className="font-wide text-[1.45rem] font-[420] leading-none tracking-[-0.01em]">{name}</span>
      </div>
    </div>
  );
}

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
        <ButtonLink icon="log-in" href="/login?next=/membership" size="sm" variant={t.monthlyFee > 0 ? "primary" : "secondary"}>
          Sign in to join
        </ButtonLink>
      );
    if (!isCustomer || !mine.data) return null;
    const isCurrent = current?.id === t.id;
    if (t.monthlyFee === 0)
      return isCurrent ? null : (
        <ConfirmButton
          label={`Switch to ${t.name}`}
          icon="sparkles"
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
      <Button icon="sparkles" size="sm" variant={isCurrent ? "secondary" : "primary"} onClick={() => setBuying(t)}>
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
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((t, i) => {
            const isCurrent = current?.id === t.id;
            return (
              <article key={t.id} className={cx("glass flex flex-col rounded-sheet p-2", isCurrent && "ring-2 ring-accent/70")}>
                <MemberCard name={t.name} level={i} />
                <div className="flex flex-1 flex-col px-4 pb-4 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semiwide text-[1.2rem] font-semibold">{t.name}</h2>
                    {isCurrent && <Badge tone="accent">Your membership</Badge>}
                  </div>
                  {t.description && <p className="mt-1.5 text-sm text-ink-2">{t.description}</p>}
                  <p className="mt-5">
                    <span className="font-semiwide text-[1.75rem] font-[480] leading-none">{t.monthlyFee > 0 ? peso(t.monthlyFee) : "Free"}</span>
                    {t.monthlyFee > 0 && <span className="text-sm text-ink-3"> a month</span>}
                  </p>
                  <dl className="mt-5 space-y-2.5 border-t border-rule pt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-2">Off every fare</dt>
                      <dd className="font-semibold">{t.discountPercent > 0 ? `${t.discountPercent}%` : "None"}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-2">Points earned</dt>
                      <dd className="font-semibold">{t.pointsMultiplier === 1 ? "Standard" : `${t.pointsMultiplier}×`}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-2">Saved on a {peso(EXAMPLE_FARE)} charter</dt>
                      <dd className="font-semibold">{t.discountPercent > 0 ? peso((EXAMPLE_FARE * t.discountPercent) / 100) : "None"}</dd>
                    </div>
                  </dl>
                  <div className="mt-auto pt-6 [&>a]:w-full [&>button]:w-full">{action(t)}</div>
                </div>
              </article>
            );
          })}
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
