"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { plainDate, todayPh } from "@/lib/format";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { crewRole, options } from "@/lib/labels";
import type { Aircraft, CrewMember, CrewRole, Paged } from "@/lib/types";
import { ConfirmButton, Modal } from "../modal";
import { useToast } from "../toast";
import { Badge, Button, CheckboxField, DataTable, ErrorBlock, FilterSelect, FormError, PageHeader, Pager, Panel, SearchInput, SelectField, TextField, Toolbar, type Column } from "../ui";

interface CrewValues {
  aircraftId: string;
  name: string;
  role: CrewRole | "";
  licenseNo: string;
  licenseExpiry: string;
  phoneNo: string;
  isActive: boolean;
}

const blank: CrewValues = { aircraftId: "", name: "", role: "", licenseNo: "", licenseExpiry: "", phoneNo: "", isActive: true };
const flightCrew = (role: CrewRole | "") => role === "PILOT" || role === "CO_PILOT";

function daysUntil(isoDate: string) {
  return Math.round((new Date(`${isoDate}T00:00:00Z`).getTime() - new Date(`${todayPh()}T00:00:00Z`).getTime()) / 86_400_000);
}

/** Crew roster (FR-13): pilots, co-pilots, cabin crew and engineers, each assigned to one aircraft. */
export function CrewManager({ admin }: { admin?: boolean }) {
  const params = useSearchParams();
  const toast = useToast();
  const [aircraftId, setAircraftId] = useState(params.get("aircraft") ?? "");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CrewMember | "new" | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<CrewMember>>("/api/crew-members", { aircraftId, role, isActive: active, search: q, page, pageSize: 25 });
  const fleet = useApi<Paged<Aircraft>>("/api/aircraft/manage", { pageSize: 100 });
  const rows = list.data ?? list.previous;
  const aircraftOptions = (fleet.data?.items ?? []).map((a) => ({
    value: a.id,
    label: `${a.registrationNo} ${a.model}${admin ? ` (${a.operatorName})` : ""}`,
  }));
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<CrewMember>[] = [
    {
      key: "name",
      header: "Name",
      cell: (c) => (
        <div>
          <p className="font-semibold">{c.name}</p>
          {c.phoneNo && <p className="text-[0.8125rem] text-ink-3">{c.phoneNo}</p>}
        </div>
      ),
    },
    { key: "role", header: "Role", cell: (c) => crewRole[c.role] },
    {
      key: "aircraft",
      header: "Aircraft",
      cell: (c) => (
        <span>
          <span className="code font-semibold">{c.aircraftRegistration}</span> <span className="text-ink-2">{c.aircraftModel}</span>
        </span>
      ),
    },
    {
      key: "licence",
      header: "Licence",
      cell: (c) => {
        if (!c.licenseNo && !c.licenseExpiry) return <span className="text-ink-3">{flightCrew(c.role) ? "Missing" : "Not required"}</span>;
        const days = c.licenseExpiry ? daysUntil(c.licenseExpiry) : null;
        return (
          <div>
            {c.licenseNo && <p className="code whitespace-nowrap">{c.licenseNo}</p>}
            {c.licenseExpiry && (
              <p className={days !== null && days < 0 ? "text-danger" : days !== null && days <= 30 ? "text-warn" : "text-ink-3"}>
                {days !== null && days < 0 ? "Expired" : "Valid to"} {plainDate(c.licenseExpiry)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (c) =>
        !c.isActive ? <Badge>Off roster</Badge> : flightCrew(c.role) && !c.licenseValid ? <Badge tone="danger">Can&apos;t fly</Badge> : <Badge tone="ok">On roster</Badge>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <ConfirmButton
            label={<span className="sr-only">Delete {c.name}</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title={`Remove ${c.name}?`}
            body={<p>They&apos;ll be taken off {c.aircraftRegistration}&apos;s roster for good. To stand someone down for a while, edit them and untick &ldquo;On the roster&rdquo; instead.</p>}
            confirmLabel="Remove crew member"
            onConfirm={async () => {
              await api.del(`/api/crew-members/${c.id}`);
              toast.show(`${c.name} removed.`);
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
        title="Crew"
        description="An aircraft can only be booked while it has at least one pilot with a valid licence on its roster."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add crew member
          </Button>
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Name, licence or tail number" className="w-full sm:w-72" />
          <FilterSelect label="Aircraft" allLabel="All aircraft" value={aircraftId} onValue={filter(setAircraftId)} options={aircraftOptions} />
          <FilterSelect label="Role" allLabel="All roles" value={role} onValue={filter(setRole)} options={options(crewRole)} />
          <FilterSelect
            label="Roster"
            allLabel="On and off roster"
            value={active}
            onValue={filter(setActive)}
            options={[
              { value: "true", label: "On roster" },
              { value: "false", label: "Off roster" },
            ]}
          />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Crew" rows={rows?.items} columns={columns} rowKey={(c) => c.id} loading={list.loading} empty="No crew match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
      <CrewDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        crew={editing}
        aircraftOptions={aircraftOptions}
        defaultAircraftId={aircraftId}
        onClose={() => setEditing(null)}
        onSaved={(c, created) => {
          setEditing(null);
          toast.show(created ? `${c.name} added to ${c.aircraftRegistration}.` : `${c.name} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

function CrewDialog({
  crew,
  aircraftOptions,
  defaultAircraftId,
  onClose,
  onSaved,
}: {
  crew: CrewMember | "new" | null;
  aircraftOptions: { value: string; label: string }[];
  defaultAircraftId: string;
  onClose: () => void;
  onSaved: (c: CrewMember, created: boolean) => void;
}) {
  const existing = crew && crew !== "new" ? crew : null;
  const form = useForm<CrewValues>(
    existing
      ? {
          aircraftId: existing.aircraftId,
          name: existing.name,
          role: existing.role,
          licenseNo: existing.licenseNo ?? "",
          licenseExpiry: existing.licenseExpiry ?? "",
          phoneNo: existing.phoneNo ?? "",
          isActive: existing.isActive,
        }
      : { ...blank, aircraftId: defaultAircraftId },
  );
  const v = form.values;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const body = {
        aircraftId: v.aircraftId || null,
        name: v.name.trim() || null,
        role: v.role || null,
        licenseNo: v.licenseNo.trim() || null,
        licenseExpiry: v.licenseExpiry || null,
        phoneNo: v.phoneNo.trim() || null,
        isActive: v.isActive,
      };
      const saved = existing ? await api.put<CrewMember>(`/api/crew-members/${existing.id}`, body) : await api.post<CrewMember>("/api/crew-members", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={crew !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${existing.name}` : "Add a crew member"} size="md">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <SelectField
          label="Aircraft"
          placeholder="Choose an aircraft"
          value={v.aircraftId}
          onValue={(x) => form.set("aircraftId", x)}
          options={aircraftOptions}
          error={form.errors.aircraftId}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" value={v.name} onValue={(x) => form.set("name", x)} error={form.errors.name} autoComplete="off" />
          <SelectField label="Role" placeholder="Choose a role" value={v.role} onValue={(x) => form.set("role", x as CrewRole)} options={options(crewRole)} error={form.errors.role} />
          <TextField
            label="Licence number"
            optional={!flightCrew(v.role)}
            value={v.licenseNo}
            onValue={(x) => form.set("licenseNo", x)}
            error={form.errors.licenseNo}
            hint={flightCrew(v.role) ? "CAAP pilot licence." : undefined}
            autoComplete="off"
          />
          <TextField label="Licence valid until" optional type="date" value={v.licenseExpiry} onValue={(x) => form.set("licenseExpiry", x)} error={form.errors.licenseExpiry} />
          <TextField
            className="sm:col-span-2"
            label="Mobile number"
            optional
            type="tel"
            value={v.phoneNo}
            onValue={(x) => form.set("phoneNo", x)}
            error={form.errors.phoneNo}
            placeholder="+63 917 123 4567"
          />
        </div>
        <CheckboxField
          label="On the roster"
          description="Untick to stand this person down without deleting them. Pilots off the roster don't count towards bookability."
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add crew member"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
