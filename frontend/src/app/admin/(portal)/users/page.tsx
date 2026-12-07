"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  CheckboxField,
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
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, peso, plainDate } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { userRole } from "@/lib/labels";
import type { Paged, SubscriptionTier, UserListItem, UserRole } from "@/lib/types";

interface UserValues {
  role: "CUSTOMER" | "ADMIN";
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  birthday: string;
  phoneNo: string;
  address: string;
  subscriptionTierId: string;
  subscriptionExpiresAt: string;
  isActive: boolean;
}

const blank: UserValues = {
  role: "CUSTOMER",
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  birthday: "",
  phoneNo: "",
  address: "",
  subscriptionTierId: "",
  subscriptionExpiresAt: "",
  isActive: true,
};

const roleOptions: { value: UserRole; label: string }[] = [
  { value: "CUSTOMER", label: "Customers" },
  { value: "ADMIN", label: "Administrators" },
  { value: "OWNER", label: "Operators" },
];

/** YYYY-MM-DD in Philippine time, for a date input. */
const phDay = (iso: string | null | undefined) => (iso ? new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10) : "");

/** Customer and staff accounts (FR-15). Operators have their own page because they carry a licence. */
export default function AdminUsersPage() {
  const toast = useToast();
  const { profile } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<UserListItem | "new" | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<UserListItem>>("/api/users", { search: q, role, isActive: active, page, pageSize: 25 });
  const tiers = useApi<SubscriptionTier[]>("/api/subscription-tiers", { includeInactive: true });
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<UserListItem>[] = [
    {
      key: "name",
      header: "Name",
      cell: (u) => (
        <div>
          <p className="font-bold">
            {u.fullName}
            {u.id === profile?.id && <span className="font-normal text-ink-3"> (you)</span>}
          </p>
          <p className="text-[0.8125rem] text-ink-3">{u.email}</p>
        </div>
      ),
    },
    { key: "role", header: "Role", cell: (u) => userRole[u.role] },
    {
      key: "membership",
      header: "Membership",
      cell: (u) =>
        u.role !== "CUSTOMER" ? (
          <span className="text-ink-3">Not a customer</span>
        ) : (
          <div>
            <p>{u.tierName ?? "None"}</p>
            {u.subscriptionExpiresAt && <p className="text-[0.8125rem] text-ink-3">Until {date(u.subscriptionExpiresAt)}</p>}
          </div>
        ),
    },
    {
      key: "wallet",
      header: "Wallet",
      align: "right",
      cell: (u) => (u.walletBalance === null || u.walletBalance === undefined ? <span className="text-ink-3">None</span> : <span className="tnum">{peso(u.walletBalance)}</span>),
    },
    { key: "bookings", header: "Bookings", align: "right", cell: (u) => <span className="tnum">{u.reservationCount}</span> },
    {
      key: "signin",
      header: "Last signed in",
      cell: (u) => (u.lastLoginAt ? <span className="whitespace-nowrap text-ink-2">{date(u.lastLoginAt)}</span> : <span className="text-ink-3">Not yet</span>),
    },
    { key: "status", header: "Status", cell: (u) => (u.isActive ? <Badge tone="ok">Active</Badge> : <Badge tone="danger">Deactivated</Badge>) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (u) =>
        u.role === "OWNER" ? (
          <Link href={`/admin/owners?search=${encodeURIComponent(u.email)}`} className="whitespace-nowrap text-sm font-bold text-blue hover:underline">
            Open in Operators
          </Link>
        ) : (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(u)} aria-label={`Edit ${u.fullName}`}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Button>
            {u.id !== profile?.id && (
              <ConfirmButton
                label={<span className="sr-only">Delete {u.fullName}</span>}
                icon={<Trash className="size-4" aria-hidden />}
                variant="ghost"
                title={`Delete ${u.fullName}?`}
                body={
                  <p>
                    Their account, wallet and points are deleted for good. Accounts with bookings or payments are kept for the records: edit them and untick
                    &ldquo;Account is active&rdquo; instead.
                  </p>
                }
                confirmLabel="Delete account"
                onConfirm={async () => {
                  await api.del(`/api/users/${u.id}`);
                  toast.show(`${u.fullName} deleted.`);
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
      <PageTitle title="Customers and staff" />
      <PageHeader
        title="Customers and staff"
        description="Accounts you add here are linked the first time someone signs in with the same email, using Google or a password."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add account
          </Button>
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Name, email or phone" />
          <FilterSelect label="Role" allLabel="Everyone" value={role} onValue={filter(setRole)} options={roleOptions} />
          <FilterSelect
            label="Status"
            allLabel="Active and deactivated"
            value={active}
            onValue={filter(setActive)}
            options={[
              { value: "true", label: "Active" },
              { value: "false", label: "Deactivated" },
            ]}
          />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Accounts" rows={rows?.items} columns={columns} rowKey={(u) => u.id} loading={list.loading} empty="No accounts match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      <UserDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        user={editing}
        self={editing !== null && editing !== "new" && editing.id === profile?.id}
        tiers={tiers.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={(u, created) => {
          setEditing(null);
          toast.show(created ? `${u.fullName} added. They can sign in with ${u.email}.` : `${u.fullName} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

function UserDialog({
  user,
  self,
  tiers,
  onClose,
  onSaved,
}: {
  user: UserListItem | "new" | null;
  self: boolean;
  tiers: SubscriptionTier[];
  onClose: () => void;
  onSaved: (u: UserListItem, created: boolean) => void;
}) {
  const existing = user && user !== "new" ? user : null;
  const form = useForm<UserValues>(
    existing
      ? {
          role: existing.role === "ADMIN" ? "ADMIN" : "CUSTOMER",
          firstName: existing.firstName,
          middleName: existing.middleName ?? "",
          lastName: existing.lastName,
          email: existing.email,
          birthday: existing.birthday ?? "",
          phoneNo: existing.phoneNo ?? "",
          address: existing.address ?? "",
          subscriptionTierId: existing.subscriptionTierId ?? "",
          subscriptionExpiresAt: phDay(existing.subscriptionExpiresAt),
          isActive: existing.isActive,
        }
      : blank,
  );
  const v = form.values;
  const customer = v.role === "CUSTOMER";
  const tier = tiers.find((t) => t.id === v.subscriptionTierId);
  const emailLocked = Boolean(existing?.isLinked);
  const roleLocked = self || (existing?.role === "CUSTOMER" && existing.reservationCount > 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const text = (s: string) => s.trim() || null;
      const body = {
        role: v.role,
        firstName: text(v.firstName),
        middleName: text(v.middleName),
        lastName: text(v.lastName),
        email: text(v.email),
        birthday: v.birthday || null,
        phoneNo: text(v.phoneNo),
        address: text(v.address),
        isActive: v.isActive,
        subscriptionTierId: customer ? v.subscriptionTierId || null : null,
        // The end of the chosen day, Philippine time.
        subscriptionExpiresAt: customer && v.subscriptionExpiresAt ? `${v.subscriptionExpiresAt}T23:59:59+08:00` : null,
      };
      const saved = existing ? await api.put<UserListItem>(`/api/users/${existing.id}`, body) : await api.post<UserListItem>("/api/users", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={user !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${existing.fullName}` : "Add an account"} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <SelectField
          label="Role"
          value={v.role}
          onValue={(x) => form.set("role", x as UserValues["role"])}
          options={[
            { value: "CUSTOMER", label: "Customer" },
            { value: "ADMIN", label: "Administrator" },
          ]}
          error={form.errors.role}
          disabled={roleLocked}
          hint={
            self
              ? "You can't change your own role."
              : roleLocked
                ? "This customer has bookings, so the role stays."
                : "To add an aircraft operator, use the Operators page."
          }
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="First name" value={v.firstName} onValue={(x) => form.set("firstName", x)} error={form.errors.firstName} autoComplete="off" />
          <TextField label="Middle name" optional value={v.middleName} onValue={(x) => form.set("middleName", x)} error={form.errors.middleName} autoComplete="off" />
          <TextField label="Last name" value={v.lastName} onValue={(x) => form.set("lastName", x)} error={form.errors.lastName} autoComplete="off" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Email"
            type="email"
            value={v.email}
            onValue={(x) => form.set("email", x)}
            error={form.errors.email}
            disabled={emailLocked}
            hint={emailLocked ? "They already sign in with this email, so it can't be changed here." : "They sign in with this address."}
            autoComplete="off"
          />
          <TextField
            label="Birthday"
            type="date"
            optional={!customer}
            value={v.birthday}
            onValue={(x) => form.set("birthday", x)}
            error={form.errors.birthday}
            hint="Must be 18 or older."
          />
          <TextField label="Mobile number" optional type="tel" value={v.phoneNo} onValue={(x) => form.set("phoneNo", x)} error={form.errors.phoneNo} placeholder="+63 917 123 4567" />
          <TextField label="Address" optional value={v.address} onValue={(x) => form.set("address", x)} error={form.errors.address} />
        </div>
        {customer && (
          <fieldset className="grid gap-4 rounded-[var(--radius-control)] border border-rule p-4 sm:grid-cols-2">
            <legend className="px-1 text-[0.8125rem] font-bold">Membership</legend>
            <SelectField
              label="Tier"
              placeholder="Free tier"
              value={tier && tier.monthlyFee > 0 ? v.subscriptionTierId : ""}
              onValue={(x) => form.set("subscriptionTierId", x)}
              options={tiers.filter((t) => t.monthlyFee > 0).map((t) => ({
                value: t.id,
                label: `${t.name}, ${peso(t.monthlyFee)} a month${t.isActive ? "" : " (retired)"}`,
              }))}
              error={form.errors.subscriptionTierId}
            />
            <TextField
              label="Paid until"
              optional
              type="date"
              value={v.subscriptionExpiresAt}
              onValue={(x) => form.set("subscriptionExpiresAt", x)}
              error={form.errors.subscriptionExpiresAt}
              hint={
                tier && tier.monthlyFee > 0
                  ? v.subscriptionExpiresAt
                    ? `${tier.name} benefits end after ${plainDate(v.subscriptionExpiresAt)}.`
                    : "No end date: the tier stays on until you change it."
                  : "Only used for paid tiers."
              }
            />
          </fieldset>
        )}
        <CheckboxField
          label="Account is active"
          description={self ? "You can't deactivate your own account." : "Deactivated accounts can't sign in. Their bookings and payments are kept."}
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
          disabled={self}
          error={form.errors.isActive}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
