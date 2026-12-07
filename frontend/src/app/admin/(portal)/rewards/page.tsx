"use client";

import { Plus, Trash } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { RewardDescription } from "@/components/reward-description";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  DataTable,
  ErrorBlock,
  FilterSelect,
  FormError,
  PageHeader,
  PageTitle,
  Pager,
  Panel,
  SearchInput,
  SelectField,
  TextField,
  Toolbar,
  cx,
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { date, dateTime, num, plainDate } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { options, rewardType } from "@/lib/labels";
import type { Paged, Reward, UserListItem } from "@/lib/types";

const signedPoints = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n))}`;

/** The points ledger (FR-29 to FR-31): every point earned, redeemed, expired or given by FLYNX. */
export default function AdminRewardsPage() {
  const toast = useToast();
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<Reward>>("/api/rewards", { type, search: q, page, pageSize: 30 });
  const rows = list.data ?? list.previous;

  const columns: Column<Reward>[] = [
    { key: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap text-ink-2">{dateTime(r.createdAt)}</span> },
    { key: "customer", header: "Customer", cell: (r) => <span className="whitespace-nowrap font-semibold">{r.customerName}</span> },
    {
      key: "entry",
      header: "Entry",
      cell: (r) => (
        <div className="flex items-start gap-2">
          <Badge tone={rewardType[r.type].tone}>{rewardType[r.type].label}</Badge>
          <span className="text-ink-2">
            <RewardDescription reward={r} href={(id) => `/admin/reservations/${id}`} />
          </span>
        </div>
      ),
    },
    {
      key: "points",
      header: "Points",
      align: "right",
      cell: (r) => <span className={cx("font-semibold", r.points > 0 && "text-ok")}>{signedPoints(r.points)}</span>,
    },
    {
      key: "expires",
      header: "Expires",
      cell: (r) => (r.points > 0 ? <span className="whitespace-nowrap text-ink-2">{r.expiresAt ? date(r.expiresAt) : "Never"}</span> : null),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (r) =>
        (r.type === "BONUS" || r.type === "ADJUSTMENT") && !r.reservationId ? (
          <ConfirmButton
            label={<span className="sr-only">Delete this entry</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title="Delete this entry?"
            body={
              <p>
                {signedPoints(r.points)} points {r.points > 0 ? "are taken back from" : "are given back to"} {r.customerName}. This can&apos;t be done if
                they&apos;ve already used the points.
              </p>
            }
            confirmLabel="Delete entry"
            onConfirm={async () => {
              await api.del(`/api/rewards/${r.id}`);
              toast.show("Entry deleted.");
              list.reload();
            }}
          />
        ) : null,
    },
  ];

  return (
    <>
      <PageTitle title="Points ledger" />
      <PageHeader
        title="Points ledger"
        description="Every point earned on flights, redeemed, expired, or added by FLYNX. Earned and redeemed entries are permanent."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Give or take points
          </Button>
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput
            value={search}
            onValue={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Customer, booking or description"
            className="w-full sm:w-80"
          />
          <FilterSelect
            label="Type"
            allLabel="All entries"
            value={type}
            onValue={(v) => {
              setType(v);
              setPage(1);
            }}
            options={options(rewardType)}
          />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Points ledger" rows={rows?.items} columns={columns} rowKey={(r) => r.id} loading={list.loading} empty="No entries match." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      {adding && (
        <AddPointsDialog
          onClose={() => setAdding(false)}
          onSaved={(r) => {
            setAdding(false);
            toast.show(`${signedPoints(r.points)} points for ${r.customerName}.`);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function AddPointsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (r: Reward) => void }) {
  const [find, setFind] = useState("");
  const q = useDebounced(find.trim(), 300);
  const customers = useApi<Paged<UserListItem>>("/api/users", { role: "CUSTOMER", isActive: true, search: q, pageSize: 50 });
  const form = useForm({ userId: "", type: "BONUS" as "BONUS" | "ADJUSTMENT", direction: "add" as "add" | "take", points: "", description: "", expiresAt: "" });
  const v = form.values;
  const customerOptions = (customers.data?.items ?? []).map((u) => ({ value: u.id, label: `${u.fullName} (${u.email})` }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const n = Number(v.points);
      const points = v.points.trim() === "" || !Number.isInteger(n) ? null : v.type === "ADJUSTMENT" && v.direction === "take" ? -n : n;
      const saved = await api.post<Reward>("/api/rewards", {
        userId: v.userId || null,
        type: v.type,
        points,
        description: v.description.trim() || null,
        expiresAt: v.expiresAt ? `${v.expiresAt}T23:59:59+08:00` : null,
      });
      onSaved(saved);
    });
  };

  return (
    <Modal open onClose={() => !form.submitting && onClose()} title="Give or take points" size="md">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <div className="space-y-2">
          <SearchInput value={find} onValue={setFind} placeholder="Find a customer by name or email" label="Find a customer" className="w-full" />
          <SelectField
            label="Customer"
            placeholder={customers.loading ? "Loading customers" : customerOptions.length ? "Choose a customer" : "No customers match"}
            value={v.userId}
            onValue={(x) => form.set("userId", x)}
            options={customerOptions}
            error={form.errors.userId}
          />
        </div>
        <SelectField
          label="Kind of entry"
          value={v.type}
          onValue={(x) => form.set("type", x as "BONUS" | "ADJUSTMENT")}
          options={[
            { value: "BONUS", label: "Bonus: extra points as a thank-you or promotion" },
            { value: "ADJUSTMENT", label: "Adjustment: correct a customer's balance" },
          ]}
          error={form.errors.type}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {v.type === "ADJUSTMENT" && (
            <SelectField
              label="Direction"
              value={v.direction}
              onValue={(x) => form.set("direction", x as "add" | "take")}
              options={[
                { value: "add", label: "Add points" },
                { value: "take", label: "Take points away" },
              ]}
            />
          )}
          <TextField label="Points" inputMode="numeric" value={v.points} onValue={(x) => form.set("points", x.replace(/[^\d]/g, ""))} error={form.errors.points} placeholder="1000" />
          {!(v.type === "ADJUSTMENT" && v.direction === "take") && (
            <TextField
              label="Expires on"
              optional
              type="date"
              value={v.expiresAt}
              onValue={(x) => form.set("expiresAt", x)}
              error={form.errors.expiresAt}
              hint={v.expiresAt ? `Usable until ${plainDate(v.expiresAt)}.` : v.type === "BONUS" ? "Empty: the active rule's expiry applies." : "Empty: never expires."}
            />
          )}
        </div>
        <TextField
          label="Description"
          value={v.description}
          onValue={(x) => form.set("description", x)}
          error={form.errors.description}
          placeholder="Sorry for the delayed departure on 3 December"
          hint="The customer sees this in their points history."
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            Save entry
          </Button>
        </div>
      </form>
    </Modal>
  );
}
