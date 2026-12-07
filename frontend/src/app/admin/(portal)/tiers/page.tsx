"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Badge, Button, CheckboxField, DataTable, ErrorBlock, FormError, PageHeader, PageTitle, Panel, TextAreaField, TextField, type Column } from "@/components/ui";
import { api } from "@/lib/api";
import { num, peso } from "@/lib/format";
import { useApi, useForm } from "@/lib/hooks";
import type { SubscriptionTier } from "@/lib/types";

interface TierValues {
  name: string;
  monthlyFee: string;
  discountPercent: string;
  pointsMultiplier: string;
  sortOrder: string;
  description: string;
  isActive: boolean;
}

const blank: TierValues = { name: "", monthlyFee: "", discountPercent: "0", pointsMultiplier: "1", sortOrder: "", description: "", isActive: true };

/** Membership tiers (FR-18, FR-27): what each costs a month and what it gives. */
export default function AdminTiersPage() {
  const toast = useToast();
  const [editing, setEditing] = useState<SubscriptionTier | "new" | null>(null);
  const list = useApi<SubscriptionTier[]>("/api/subscription-tiers", { includeInactive: true });

  const columns: Column<SubscriptionTier>[] = [
    {
      key: "name",
      header: "Tier",
      cell: (t) => (
        <div className="max-w-md">
          <p className="font-bold">{t.name}</p>
          {t.description && <p className="text-[0.8125rem] text-ink-3">{t.description}</p>}
        </div>
      ),
    },
    { key: "fee", header: "Monthly fee", align: "right", cell: (t) => <span className="tnum">{t.monthlyFee > 0 ? peso(t.monthlyFee) : "Free"}</span> },
    { key: "discount", header: "Fare discount", align: "right", cell: (t) => <span className="tnum">{t.discountPercent > 0 ? `${t.discountPercent}%` : "None"}</span> },
    { key: "points", header: "Points", align: "right", cell: (t) => <span className="tnum">{t.pointsMultiplier}×</span> },
    { key: "members", header: "Members", align: "right", cell: (t) => <span className="tnum">{num(t.memberCount)}</span> },
    { key: "status", header: "Status", cell: (t) => (t.isActive ? <Badge tone="ok">On sale</Badge> : <Badge>Retired</Badge>) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (t) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <ConfirmButton
            label={<span className="sr-only">Delete {t.name}</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title={`Delete the ${t.name} tier?`}
            body={<p>Tiers that customers are on can&apos;t be deleted. Untick &ldquo;On sale&rdquo; instead, so nobody new can join.</p>}
            confirmLabel="Delete tier"
            onConfirm={async () => {
              await api.del(`/api/subscription-tiers/${t.id}`);
              toast.show(`${t.name} deleted.`);
              list.reload();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageTitle title="Membership tiers" />
      <PageHeader
        title="Membership tiers"
        description="Monthly plans that take a share off the flight fare and earn points faster. Customers see them on the Membership page, in this order."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add tier
          </Button>
        }
      />
      <Panel flush>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <DataTable caption="Membership tiers" rows={list.data} columns={columns} rowKey={(t) => t.id} loading={list.loading} empty="No tiers yet." />
        )}
      </Panel>
      <p className="mt-3 max-w-2xl text-[0.8125rem] text-ink-3">
        The discount applies to the flight fare only, not to insurance. Paid tiers last a month from payment; customers renew from the Membership page.
      </p>
      <TierDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        tier={editing}
        nextOrder={(list.data?.reduce((max, t) => Math.max(max, t.sortOrder), 0) ?? 0) + 1}
        onClose={() => setEditing(null)}
        onSaved={(t, created) => {
          setEditing(null);
          toast.show(created ? `${t.name} added.` : `${t.name} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

function TierDialog({
  tier,
  nextOrder,
  onClose,
  onSaved,
}: {
  tier: SubscriptionTier | "new" | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: (t: SubscriptionTier, created: boolean) => void;
}) {
  const existing = tier && tier !== "new" ? tier : null;
  const form = useForm<TierValues>(
    existing
      ? {
          name: existing.name,
          monthlyFee: String(existing.monthlyFee),
          discountPercent: String(existing.discountPercent),
          pointsMultiplier: String(existing.pointsMultiplier),
          sortOrder: String(existing.sortOrder),
          description: existing.description ?? "",
          isActive: existing.isActive,
        }
      : { ...blank, sortOrder: String(nextOrder) },
  );
  const v = form.values;
  const toNum = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));
  const example = 250_000;
  const discount = toNum(v.discountPercent) ?? 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const body = {
        name: v.name.trim() || null,
        monthlyFee: toNum(v.monthlyFee),
        discountPercent: toNum(v.discountPercent),
        pointsMultiplier: toNum(v.pointsMultiplier),
        sortOrder: toNum(v.sortOrder) ?? 0,
        description: v.description.trim() || null,
        isActive: v.isActive,
      };
      const saved = existing
        ? await api.put<SubscriptionTier>(`/api/subscription-tiers/${existing.id}`, body)
        : await api.post<SubscriptionTier>("/api/subscription-tiers", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={tier !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${existing.name}` : "Add a membership tier"} size="md">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
          <TextField label="Name" value={v.name} onValue={(x) => form.set("name", x)} error={form.errors.name} autoComplete="off" />
          <TextField label="Order" inputMode="numeric" value={v.sortOrder} onValue={(x) => form.set("sortOrder", x)} error={form.errors.sortOrder} hint="Lowest first" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Monthly fee (₱)" inputMode="decimal" value={v.monthlyFee} onValue={(x) => form.set("monthlyFee", x)} error={form.errors.monthlyFee} hint="0 for a free tier" />
          <TextField label="Fare discount (%)" inputMode="decimal" value={v.discountPercent} onValue={(x) => form.set("discountPercent", x)} error={form.errors.discountPercent} hint="Up to 50" />
          <TextField label="Points multiplier" inputMode="decimal" value={v.pointsMultiplier} onValue={(x) => form.set("pointsMultiplier", x)} error={form.errors.pointsMultiplier} hint="1 to 5" />
        </div>
        {discount > 0 && discount <= 50 && (
          <p className="text-[0.8125rem] text-ink-2">
            On a {peso(example)} fare, members save {peso((example * discount) / 100)}.
          </p>
        )}
        <TextAreaField label="Description" optional value={v.description} onValue={(x) => form.set("description", x)} error={form.errors.description} rows={2} hint="One line on the Membership page." />
        <CheckboxField
          label="On sale"
          description="Untick to retire the tier: nobody new can join, and current members keep it until it runs out."
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
          error={form.errors.isActive}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add tier"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
