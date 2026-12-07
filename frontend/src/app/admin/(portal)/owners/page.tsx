"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ConfirmButton, Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  CheckboxField,
  DataTable,
  ErrorBlock,
  Facts,
  FilterSelect,
  FormError,
  LoadingBlock,
  PageHeader,
  PageTitle,
  Pager,
  Panel,
  SearchInput,
  SelectField,
  TextAreaField,
  TextField,
  Toolbar,
  cx,
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { date, plainDate } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { options, verificationStatus } from "@/lib/labels";
import type { Owner, Paged, VerificationStatus } from "@/lib/types";

export default function AdminOwnersPage() {
  return (
    <>
      <PageTitle title="Operators" />
      <Suspense fallback={<LoadingBlock lines={8} />}>
        <Operators />
      </Suspense>
    </>
  );
}

const operatorName = (o: Owner) => o.companyName ?? o.fullName;

/** Aircraft owners and operators (FR-15, FR-35). Only verified operators' aircraft can be booked (BR-10). */
function Operators() {
  const params = useSearchParams();
  const toast = useToast();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Owner | "new" | null>(null);
  const [reviewing, setReviewing] = useState<Owner | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<Owner>>("/api/owners", { search: q, status, page, pageSize: 25 });
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<Owner>[] = [
    {
      key: "operator",
      header: "Operator",
      cell: (o) => (
        <div>
          <p className="font-semibold">{operatorName(o)}</p>
          <p className="text-[0.8125rem] text-ink-3">
            {o.companyName ? `${o.fullName}, ` : ""}
            {o.email}
          </p>
        </div>
      ),
    },
    { key: "licence", header: "Licence", cell: (o) => <span className="code whitespace-nowrap text-[0.8125rem]">{o.licenseCert}</span> },
    {
      key: "aircraft",
      header: "Aircraft",
      align: "right",
      cell: (o) =>
        o.aircraftCount > 0 ? (
          <Link href={`/admin/aircraft?owner=${o.id}`} className="font-semibold text-blue hover:underline">
            {o.aircraftCount}
          </Link>
        ) : (
          <span className="text-ink-3">0</span>
        ),
    },
    {
      key: "verification",
      header: "Verification",
      cell: (o) => (
        <div>
          <Badge tone={verificationStatus[o.verificationStatus].tone}>{verificationStatus[o.verificationStatus].label}</Badge>
          {o.verificationStatus === "VERIFIED" && o.verifiedAt && <p className="mt-0.5 text-[0.8125rem] text-ink-3">Since {date(o.verifiedAt)}</p>}
          {o.verificationStatus === "PENDING" && <p className="mt-0.5 text-[0.8125rem] text-ink-3">Joined {date(o.createdAt)}</p>}
        </div>
      ),
    },
    {
      key: "account",
      header: "Account",
      cell: (o) => (!o.isActive ? <Badge tone="danger">Deactivated</Badge> : o.isLinked ? <span className="text-ink-2">Signed in</span> : <span className="text-ink-3">Not signed in yet</span>),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (o) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant={o.verificationStatus === "PENDING" ? "primary" : "secondary"} onClick={() => setReviewing(o)}>
            {o.verificationStatus === "PENDING" ? "Review" : "Verification"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(o)} aria-label={`Edit ${operatorName(o)}`}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <ConfirmButton
            label={<span className="sr-only">Delete {operatorName(o)}</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title={`Delete ${operatorName(o)}?`}
            body={
              <p>
                The operator and their sign-in profile are deleted for good. Operators who still have aircraft can&apos;t be deleted: suspend them, or move
                their aircraft first.
              </p>
            }
            confirmLabel="Delete operator"
            onConfirm={async () => {
              await api.del(`/api/owners/${o.id}`);
              toast.show(`${operatorName(o)} deleted.`);
              list.reload();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Operators"
        description="Aircraft owners and charter operators. Customers can only book aircraft from verified operators."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add operator
          </Button>
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Company, name, email or licence" className="w-full sm:w-80" />
          <FilterSelect label="Verification" allLabel="Any verification" value={status} onValue={filter(setStatus)} options={options(verificationStatus)} />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Operators" rows={rows?.items} columns={columns} rowKey={(o) => o.id} loading={list.loading} empty="No operators match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      <VerifyDialog
        key={reviewing?.id ?? "none"}
        owner={reviewing}
        onClose={() => setReviewing(null)}
        onSaved={(o) => {
          setReviewing(null);
          toast.show(`${operatorName(o)} is now ${verificationStatus[o.verificationStatus].label.toLowerCase()}.`);
          list.reload();
        }}
      />
      <OwnerDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        owner={editing}
        onClose={() => setEditing(null)}
        onSaved={(o, created) => {
          setEditing(null);
          toast.show(created ? `${operatorName(o)} added. They can sign in with ${o.email}.` : `${operatorName(o)} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

const decisions: { value: VerificationStatus; label: string; description: string }[] = [
  { value: "VERIFIED", label: "Verify", description: "The licence checks out. Their active, crewed aircraft can be booked." },
  { value: "REJECTED", label: "Reject", description: "The licence can't be accepted. Their aircraft stay off FLYNX." },
  { value: "SUSPENDED", label: "Suspend", description: "Take a verified operator off FLYNX for now. Booked flights stay booked." },
  { value: "PENDING", label: "Back to pending", description: "Still checking. Their aircraft can't be booked meanwhile." },
];

/** FR-35: approve, reject or suspend an operator, with a note that is sent to them. */
function VerifyDialog({ owner, onClose, onSaved }: { owner: Owner | null; onClose: () => void; onSaved: (o: Owner) => void }) {
  const form = useForm<{ status: VerificationStatus | ""; notes: string }>({
    status: owner ? (owner.verificationStatus === "PENDING" ? "VERIFIED" : owner.verificationStatus) : "",
    notes: owner?.verificationNotes ?? "",
  });
  if (!owner) return <Modal open={false} onClose={onClose} title="" />;
  const o = owner;
  const v = form.values;
  const needsNote = v.status === "REJECTED" || v.status === "SUSPENDED";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const saved = await api.post<Owner>(`/api/owners/${o.id}/verify`, { status: v.status || null, notes: v.notes.trim() || null });
      onSaved(saved);
    });
  };

  return (
    <Modal open onClose={() => !form.submitting && onClose()} title={`Verify ${operatorName(o)}`} description="Check the licence with CAAP before you verify." size="lg">
      <form onSubmit={submit} noValidate className="space-y-5">
        <Facts
          items={[
            ["Company", o.companyName ?? "None given"],
            ["Contact", `${o.fullName}, ${o.email}${o.phoneNo ? `, ${o.phoneNo}` : ""}`],
            ["Licence or AOC", <span key="l" className="code font-semibold">{o.licenseCert}</span>],
            ["Address", o.address ?? "None given"],
            ["Aircraft listed", String(o.aircraftCount)],
            ["Now", <Badge key="s" tone={verificationStatus[o.verificationStatus].tone}>{verificationStatus[o.verificationStatus].label}</Badge>],
          ]}
        />
        <FormError message={form.formError} />
        <fieldset>
          <legend className="text-[0.8125rem] font-semibold">Decision</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {decisions.map((d) => (
              <label
                key={d.value}
                className={cx(
                  "flex cursor-pointer gap-3 rounded-[var(--radius-control)] border px-3.5 py-3",
                  v.status === d.value ? "border-blue bg-blue-tint" : "border-rule-strong hover:border-ink-3",
                )}
              >
                <input
                  type="radio"
                  name="decision"
                  value={d.value}
                  checked={v.status === d.value}
                  onChange={() => form.set("status", d.value)}
                  className="mt-1 size-4 shrink-0 accent-accent"
                />
                <span className="text-sm">
                  <span className="font-semibold">{d.label}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-2">{d.description}</span>
                </span>
              </label>
            ))}
          </div>
          {form.errors.status && <p className="mt-1.5 text-[0.8125rem] text-danger">{form.errors.status}</p>}
        </fieldset>
        <TextAreaField
          label="Note to the operator"
          optional={!needsNote}
          value={v.notes}
          onValue={(x) => form.set("notes", x)}
          error={form.errors.notes}
          hint={needsNote ? "Required. Say what they need to fix; it's sent to them." : "Sent to the operator with the decision."}
          rows={3}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting} disabled={!v.status}>
            Save decision
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface OwnerValues {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  birthday: string;
  phoneNo: string;
  address: string;
  companyName: string;
  licenseCert: string;
  verificationStatus: VerificationStatus;
  verificationNotes: string;
  isActive: boolean;
}

const blank: OwnerValues = {
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  birthday: "",
  phoneNo: "",
  address: "",
  companyName: "",
  licenseCert: "",
  verificationStatus: "PENDING",
  verificationNotes: "",
  isActive: true,
};

function OwnerDialog({ owner, onClose, onSaved }: { owner: Owner | "new" | null; onClose: () => void; onSaved: (o: Owner, created: boolean) => void }) {
  const existing = owner && owner !== "new" ? owner : null;
  const form = useForm<OwnerValues>(
    existing
      ? {
          firstName: existing.firstName,
          middleName: existing.middleName ?? "",
          lastName: existing.lastName,
          email: existing.email,
          birthday: existing.birthday ?? "",
          phoneNo: existing.phoneNo ?? "",
          address: existing.address ?? "",
          companyName: existing.companyName ?? "",
          licenseCert: existing.licenseCert,
          verificationStatus: existing.verificationStatus,
          verificationNotes: existing.verificationNotes ?? "",
          isActive: existing.isActive,
        }
      : blank,
  );
  const v = form.values;
  const emailLocked = Boolean(existing?.isLinked);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const text = (s: string) => s.trim() || null;
      const body = {
        firstName: text(v.firstName),
        middleName: text(v.middleName),
        lastName: text(v.lastName),
        email: text(v.email),
        birthday: v.birthday || null,
        phoneNo: text(v.phoneNo),
        address: text(v.address),
        companyName: text(v.companyName),
        licenseCert: text(v.licenseCert),
        verificationStatus: v.verificationStatus,
        verificationNotes: text(v.verificationNotes),
        isActive: v.isActive,
      };
      const saved = existing ? await api.put<Owner>(`/api/owners/${existing.id}`, body) : await api.post<Owner>("/api/owners", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={owner !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${operatorName(existing)}` : "Add an operator"} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Company name" optional value={v.companyName} onValue={(x) => form.set("companyName", x)} error={form.errors.companyName} hint="Customers see this on the aircraft." autoComplete="off" />
          <TextField label="Licence or AOC number" value={v.licenseCert} onValue={(x) => form.set("licenseCert", x)} error={form.errors.licenseCert} hint="CAAP air operator certificate or pilot licence." autoComplete="off" />
        </div>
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
          <TextField label="Mobile number" type="tel" value={v.phoneNo} onValue={(x) => form.set("phoneNo", x)} error={form.errors.phoneNo} placeholder="+63 917 123 4567" />
          <TextField label="Birthday" type="date" value={v.birthday} onValue={(x) => form.set("birthday", x)} error={form.errors.birthday} hint={v.birthday ? plainDate(v.birthday) : "Must be 18 or older."} />
          <TextField label="Address" value={v.address} onValue={(x) => form.set("address", x)} error={form.errors.address} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
          <SelectField
            label="Verification"
            value={v.verificationStatus}
            onValue={(x) => form.set("verificationStatus", x as VerificationStatus)}
            options={options(verificationStatus)}
            error={form.errors.verificationStatus}
          />
          <TextField label="Verification note" optional value={v.verificationNotes} onValue={(x) => form.set("verificationNotes", x)} error={form.errors.verificationNotes} hint="Shown to the operator in their portal." />
        </div>
        <CheckboxField
          label="Account is active"
          description="Deactivated operators can't sign in. Their aircraft and bookings are kept."
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add operator"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
