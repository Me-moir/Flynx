"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Badge, Button, CheckboxField, DataTable, ErrorBlock, FormError, LoadingBlock, Notice, PageHeader, PageTitle, Panel, TextField, type Column } from "@/components/ui";
import { api } from "@/lib/api";
import { date, num, peso } from "@/lib/format";
import { useApi, useForm } from "@/lib/hooks";
import type { RewardRule } from "@/lib/types";

/** How the active rule plays out, in the customer's terms. */
function explain(r: Pick<RewardRule, "pointsPer100Php" | "pesoValuePerPoint" | "minRedeemPoints" | "maxRedeemPercent" | "expiryMonths">) {
  const fare = 100_000;
  const earned = Math.floor((fare / 100) * r.pointsPer100Php);
  return [
    `Customers earn ${num(r.pointsPer100Php)} ${r.pointsPer100Php === 1 ? "point" : "points"} for every ₱100 they pay for a flight, once it's flown, times their membership multiplier. A ${peso(fare)} flight earns ${num(earned)} points.`,
    `Each point is worth ${peso(r.pesoValuePerPoint, { cents: true })}. Points can pay for up to ${r.maxRedeemPercent}% of a booking, or be turned into wallet credit, ${r.minRedeemPoints > 0 ? `${num(r.minRedeemPoints)} points or more at a time` : "any amount at a time"}.`,
    r.expiryMonths > 0 ? `Points expire ${r.expiryMonths} ${r.expiryMonths === 1 ? "month" : "months"} after they're earned.` : "Points never expire.",
  ];
}

/** Points rules (FR-18). Exactly one rule is active at a time. */
export default function AdminRewardRulesPage() {
  const toast = useToast();
  const [editing, setEditing] = useState<RewardRule | "new" | null>(null);
  const list = useApi<RewardRule[]>("/api/reward-rules");
  const active = list.data?.find((r) => r.isActive);

  const activate = async (r: RewardRule) => {
    await api.put<RewardRule>(`/api/reward-rules/${r.id}`, { ...r, isActive: true });
    toast.show(`${r.name} is now the active rule.`);
    list.reload();
  };

  const columns: Column<RewardRule>[] = [
    { key: "name", header: "Rule", cell: (r) => <span className="font-bold">{r.name}</span> },
    { key: "earn", header: "Points per ₱100", align: "right", cell: (r) => <span className="tnum">{num(r.pointsPer100Php)}</span> },
    { key: "value", header: "Point value", align: "right", cell: (r) => <span className="tnum">{peso(r.pesoValuePerPoint, { cents: true })}</span> },
    { key: "min", header: "Smallest redemption", align: "right", cell: (r) => <span className="tnum">{num(r.minRedeemPoints)}</span> },
    { key: "max", header: "Most of a fare", align: "right", cell: (r) => <span className="tnum">{r.maxRedeemPercent}%</span> },
    { key: "expiry", header: "Expiry", cell: (r) => (r.expiryMonths > 0 ? `${r.expiryMonths} months` : "Never") },
    { key: "status", header: "Status", cell: (r) => (r.isActive ? <Badge tone="ok">Active</Badge> : <Badge>Inactive</Badge>) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          {!r.isActive && (
            <ConfirmButton
              label="Make active"
              variant="secondary"
              tone="primary"
              title={`Make ${r.name} the active rule?`}
              body={
                <>
                  <p>
                    It replaces {active ? active.name : "the current rule"} straight away: flights completed from now on earn points under it, and redemptions use its
                    values. Points already earned keep their expiry dates.
                  </p>
                  <ul className="list-disc space-y-1 pl-4">
                    {explain(r).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </>
              }
              confirmLabel="Make active"
              onConfirm={() => activate(r)}
            />
          )}
          <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          {!r.isActive && (
            <ConfirmButton
              label={<span className="sr-only">Delete {r.name}</span>}
              icon={<Trash className="size-4" aria-hidden />}
              variant="ghost"
              title={`Delete ${r.name}?`}
              body={<p>The rule is removed. Points customers already have aren&apos;t affected.</p>}
              confirmLabel="Delete rule"
              onConfirm={async () => {
                await api.del(`/api/reward-rules/${r.id}`);
                toast.show(`${r.name} deleted.`);
                list.reload();
              }}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageTitle title="Points rules" />
      <PageHeader
        title="Points rules"
        description="How customers earn and spend FLYNX points. One rule is active at a time; keep others ready for promotions."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add rule
          </Button>
        }
      />
      {list.error ? (
        <ErrorBlock message={list.error.message} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock lines={8} />
      ) : (
        <div className="space-y-6">
          {active ? (
            <Panel title={`Active now: ${active.name}`} description={`Last changed ${date(active.updatedAt)}.`}>
              <ul className="max-w-3xl list-disc space-y-1.5 pl-4 text-sm text-ink-2">
                {explain(active).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Panel>
          ) : (
            <Notice tone="warn" title="No rule is active">
              Customers can&apos;t earn or spend points until you make a rule active.
            </Notice>
          )}
          <Panel flush>
            <DataTable caption="Points rules" rows={list.data} columns={columns} rowKey={(r) => r.id} loading={list.loading} empty="No rules yet." />
          </Panel>
        </div>
      )}
      <RuleDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        rule={editing}
        onClose={() => setEditing(null)}
        onSaved={(r, created) => {
          setEditing(null);
          toast.show(created ? `${r.name} added.` : `${r.name} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

interface RuleValues {
  name: string;
  pointsPer100Php: string;
  pesoValuePerPoint: string;
  minRedeemPoints: string;
  maxRedeemPercent: string;
  expiryMonths: string;
  isActive: boolean;
}

function RuleDialog({ rule, onClose, onSaved }: { rule: RewardRule | "new" | null; onClose: () => void; onSaved: (r: RewardRule, created: boolean) => void }) {
  const existing = rule && rule !== "new" ? rule : null;
  const form = useForm<RuleValues>(
    existing
      ? {
          name: existing.name,
          pointsPer100Php: String(existing.pointsPer100Php),
          pesoValuePerPoint: String(existing.pesoValuePerPoint),
          minRedeemPoints: String(existing.minRedeemPoints),
          maxRedeemPercent: String(existing.maxRedeemPercent),
          expiryMonths: String(existing.expiryMonths),
          isActive: existing.isActive,
        }
      : { name: "", pointsPer100Php: "1", pesoValuePerPoint: "1", minRedeemPoints: "500", maxRedeemPercent: "50", expiryMonths: "24", isActive: false },
  );
  const v = form.values;
  const toNum = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));
  const preview = {
    pointsPer100Php: toNum(v.pointsPer100Php),
    pesoValuePerPoint: toNum(v.pesoValuePerPoint),
    minRedeemPoints: toNum(v.minRedeemPoints),
    maxRedeemPercent: toNum(v.maxRedeemPercent),
    expiryMonths: toNum(v.expiryMonths),
  };
  const complete = Object.values(preview).every((x) => x !== null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const body = { name: v.name.trim() || null, ...preview, isActive: v.isActive };
      const saved = existing ? await api.put<RewardRule>(`/api/reward-rules/${existing.id}`, body) : await api.post<RewardRule>("/api/reward-rules", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={rule !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${existing.name}` : "Add a points rule"} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <TextField label="Name" value={v.name} onValue={(x) => form.set("name", x)} error={form.errors.name} placeholder="Double points December" autoComplete="off" />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Points per ₱100" inputMode="decimal" value={v.pointsPer100Php} onValue={(x) => form.set("pointsPer100Php", x)} error={form.errors.pointsPer100Php} />
          <TextField label="Value of a point (₱)" inputMode="decimal" value={v.pesoValuePerPoint} onValue={(x) => form.set("pesoValuePerPoint", x)} error={form.errors.pesoValuePerPoint} />
          <TextField label="Expiry (months)" inputMode="numeric" value={v.expiryMonths} onValue={(x) => form.set("expiryMonths", x)} error={form.errors.expiryMonths} hint="0 for never" />
          <TextField label="Smallest redemption" inputMode="numeric" value={v.minRedeemPoints} onValue={(x) => form.set("minRedeemPoints", x)} error={form.errors.minRedeemPoints} hint="In points" />
          <TextField label="Most of a fare (%)" inputMode="decimal" value={v.maxRedeemPercent} onValue={(x) => form.set("maxRedeemPercent", x)} error={form.errors.maxRedeemPercent} hint="Paid with points" />
        </div>
        {complete && (
          <div className="rounded-[var(--radius-control)] bg-blue-tint px-4 py-3">
            <p className="text-[0.8125rem] font-bold">What customers get</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[0.8125rem] text-ink-2">
              {explain(preview as Parameters<typeof explain>[0]).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        <CheckboxField
          label="Make this the active rule"
          description={
            existing?.isActive
              ? "This is the active rule. To switch it off, make another rule active."
              : "It replaces the current rule as soon as you save."
          }
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
          disabled={existing?.isActive}
          error={form.errors.isActive}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add rule"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
