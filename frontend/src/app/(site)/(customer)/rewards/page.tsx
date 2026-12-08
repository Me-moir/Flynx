"use client";

import type { FormEvent } from "react";
import { RewardDescription } from "@/components/reward-description";
import { useToast } from "@/components/toast";
import { Badge, Button, Container, DataTable, ErrorBlock, FormError, LoadingBlock, PageHeader, PageTitle, Panel, StatStrip, TextField, cx, type Column } from "@/components/ui";
import { api } from "@/lib/api";
import { date, dateTime, num, peso } from "@/lib/format";
import { useApi, useForm } from "@/lib/hooks";
import { rewardType } from "@/lib/labels";
import type { Reward, RewardSummary } from "@/lib/types";

const columns: Column<Reward>[] = [
  { key: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap">{dateTime(r.createdAt)}</span> },
  {
    key: "what",
    header: "Details",
    cell: (r) => (
      <div className="min-w-56">
        <p>
          <RewardDescription reward={r} href={(id) => `/trips/${id}`} fallback={rewardType[r.type].label} />
        </p>
        {r.expiresAt && r.points > 0 && <p className="text-[0.75rem] text-ink-3">Expires {date(r.expiresAt)}</p>}
      </div>
    ),
  },
  { key: "type", header: "Type", cell: (r) => <Badge tone={rewardType[r.type].tone}>{rewardType[r.type].label}</Badge> },
  {
    key: "points",
    header: "Points",
    align: "right",
    cell: (r) => (
      <span className={cx("whitespace-nowrap font-semibold", r.points > 0 ? "text-ok" : "text-ink")}>
        {r.points > 0 ? "+" : r.points < 0 ? "−" : ""}
        {num(Math.abs(r.points))}
      </span>
    ),
  },
];

export default function RewardsPage() {
  const summary = useApi<RewardSummary>("/api/rewards/mine");
  const toast = useToast();
  const form = useForm({ points: "" });
  const s = summary.data;
  const rule = s?.rule;
  const points = Number(form.values.points) || 0;

  const redeem = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const updated = await api.post<RewardSummary>("/api/rewards/redeem", { points: form.values.points === "" ? null : points });
      summary.setData(updated);
      form.setValues({ points: "" });
      toast.show(`Converted ${num(points)} points into ${peso(points * (rule?.pesoValuePerPoint ?? 1))} of wallet credit.`);
    });
  };

  if (summary.error)
    return (
      <Container>
        <ErrorBlock message={summary.error.message} onRetry={summary.reload} />
      </Container>
    );

  return (
    <Container>
      <PageTitle title="Points" />
      <PageHeader title="Points" description="You earn points on every flight you take. Spend them on your next fare, or turn them into wallet credit." />
      {!s ? (
        <LoadingBlock lines={8} />
      ) : (
        <>
          <StatStrip
            className="mb-10"
            items={[
              { label: "Points balance", value: num(s.balance) },
              { label: "Worth", value: peso(s.pesoValue), sub: rule ? `${peso(rule.pesoValuePerPoint, { cents: rule.pesoValuePerPoint % 1 !== 0 })} per point` : undefined },
              { label: "Expiring in 30 days", value: num(s.expiringIn30Days), sub: s.expiringIn30Days > 0 ? "Use them before they lapse" : "Nothing expiring soon" },
              { label: "Earned in total", value: num(s.lifetimeEarned) },
            ]}
          />
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
            <Panel title="History" flush>
              <DataTable
                caption="Points history"
                rows={s.entries}
                columns={columns}
                rowKey={(r) => r.id}
                empty="No points yet. You earn them when a flight you've paid for is completed."
              />
            </Panel>
            <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
              <Panel title="Turn points into wallet credit">
                {!rule ? (
                  <p className="text-sm text-ink-2">Points can&apos;t be redeemed right now.</p>
                ) : (
                  <form onSubmit={redeem} noValidate className="space-y-4">
                    <FormError message={form.formError} />
                    <TextField
                      label="Points to convert"
                      type="number"
                      inputMode="numeric"
                      min={rule.minRedeemPoints}
                      max={s.balance}
                      step={1}
                      value={form.values.points}
                      onValue={(v) => form.set("points", v)}
                      error={form.errors.points}
                      hint={`At least ${num(rule.minRedeemPoints)} points at a time.`}
                    />
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <button
                        type="button"
                        className="font-semibold text-blue hover:underline disabled:text-ink-3 disabled:no-underline"
                        disabled={s.balance === 0}
                        onClick={() => form.set("points", String(s.balance))}
                      >
                        Use all {num(s.balance)}
                      </button>
                      <span className="text-ink-2">
                        You get <span className="font-semibold text-ink">{peso(points * rule.pesoValuePerPoint)}</span>
                      </span>
                    </div>
                    <Button icon="wallet" type="submit" className="w-full" loading={form.submitting} disabled={s.balance < rule.minRedeemPoints}>
                      Convert to wallet credit
                    </Button>
                    {s.balance < rule.minRedeemPoints && (
                      <p className="text-[0.8125rem] text-ink-3">
                        You need {num(rule.minRedeemPoints - s.balance)} more points before you can convert them.
                      </p>
                    )}
                  </form>
                )}
              </Panel>
              {rule && (
                <Panel title="How points work">
                  <ul className="space-y-2.5 text-sm text-ink-2">
                    <li>
                      Every ₱100 you pay for a flight earns {num(rule.pointsPer100Php)} {rule.pointsPer100Php === 1 ? "point" : "points"}
                      {s.tier && s.tier.pointsMultiplier !== 1 ? `, times ${s.tier.pointsMultiplier} on your ${s.tier.name} membership` : ""}. Points arrive once the
                      flight is completed.
                    </li>
                    <li>
                      When you book, you can use points on up to {rule.maxRedeemPercent}% of the fare, at least {num(rule.minRedeemPoints)} at a time.
                    </li>
                    {rule.expiryMonths > 0 && <li>Points expire {rule.expiryMonths} months after you earn them.</li>}
                    <li>If you cancel a booking, the points you used on it come back to you.</li>
                  </ul>
                </Panel>
              )}
            </aside>
          </div>
        </>
      )}
    </Container>
  );
}
