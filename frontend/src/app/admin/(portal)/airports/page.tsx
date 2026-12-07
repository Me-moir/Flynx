"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ChartMap } from "@/components/chart-map";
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
  Panel,
  SearchInput,
  SelectField,
  TextField,
  Toolbar,
  type Column,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useApi, useDebounced, useForm } from "@/lib/hooks";
import { airportType, options } from "@/lib/labels";
import type { Airport, AirportType } from "@/lib/types";

interface AirportValues {
  code: string;
  name: string;
  city: string;
  country: string;
  type: AirportType | "";
  latitude: string;
  longitude: string;
  isActive: boolean;
}

const blank: AirportValues = { code: "", name: "", city: "", country: "Philippines", type: "", latitude: "", longitude: "", isActive: true };

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;

/** Airports and heliports (FR-15): where flights can start and end, and where aircraft are based. */
export default function AdminAirportsPage() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [shown, setShown] = useState("");
  const [editing, setEditing] = useState<Airport | "new" | null>(null);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Airport[]>("/api/airports", { includeInactive: true, search: q, type });
  const all = list.data ?? list.previous;
  const rows = all?.filter((a) => shown === "" || String(a.isActive) === shown);

  const columns: Column<Airport>[] = [
    { key: "code", header: "Code", cell: (a) => <span className="code font-bold">{a.code}</span> },
    {
      key: "name",
      header: "Name",
      cell: (a) => (
        <div>
          <p className="font-bold">{a.name}</p>
          <p className="text-[0.8125rem] text-ink-3">
            {a.city}, {a.country}
          </p>
        </div>
      ),
    },
    { key: "type", header: "Type", cell: (a) => airportType[a.type] },
    {
      key: "position",
      header: "Position",
      cell: (a) => (
        <span className="whitespace-nowrap text-[0.8125rem] text-ink-2 tnum">
          {coord(a.latitude, "N", "S")}, {coord(a.longitude, "E", "W")}
        </span>
      ),
    },
    { key: "based", header: "Aircraft based here", align: "right", cell: (a) => <span className="tnum">{a.basedAircraftCount}</span> },
    { key: "status", header: "Status", cell: (a) => (a.isActive ? <Badge tone="ok">Bookable</Badge> : <Badge>Hidden</Badge>) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (a) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(a)} aria-label={`Edit ${a.code}`}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <ConfirmButton
            label={<span className="sr-only">Delete {a.code}</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title={`Delete ${a.code}?`}
            body={
              <p>
                {a.name} is removed from FLYNX for good. Airports that aircraft are based at, or that bookings use, can&apos;t be deleted: edit them and untick
                &ldquo;Customers can fly here&rdquo; instead.
              </p>
            }
            confirmLabel="Delete airport"
            onConfirm={async () => {
              await api.del(`/api/airports/${a.id}`);
              toast.show(`${a.code} deleted.`);
              list.reload();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageTitle title="Airports" />
      <PageHeader
        title="Airports and heliports"
        description="Where customers can fly from and to, and where aircraft are based. Helicopters can use both; planes only use airports."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add airport
          </Button>
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={setSearch} placeholder="Code, name or city" />
          <FilterSelect label="Type" allLabel="Airports and heliports" value={type} onValue={setType} options={options(airportType)} />
          <FilterSelect
            label="Status"
            allLabel="Bookable and hidden"
            value={shown}
            onValue={setShown}
            options={[
              { value: "true", label: "Bookable" },
              { value: "false", label: "Hidden" },
            ]}
          />
          {rows && <span className="ml-auto text-[0.8125rem] text-ink-3">{rows.length === 1 ? "1 place" : `${rows.length} places`}</span>}
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <DataTable caption="Airports" rows={rows} columns={columns} rowKey={(a) => a.id} loading={list.loading} empty="No airports match these filters." />
        )}
      </Panel>
      <AirportDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        airport={editing}
        onClose={() => setEditing(null)}
        onSaved={(a, created) => {
          setEditing(null);
          toast.show(created ? `${a.code} added.` : `${a.code} saved.`);
          list.reload();
        }}
      />
    </>
  );
}

function AirportDialog({ airport, onClose, onSaved }: { airport: Airport | "new" | null; onClose: () => void; onSaved: (a: Airport, created: boolean) => void }) {
  const existing = airport && airport !== "new" ? airport : null;
  const form = useForm<AirportValues>(
    existing
      ? {
          code: existing.code,
          name: existing.name,
          city: existing.city,
          country: existing.country,
          type: existing.type,
          latitude: String(existing.latitude),
          longitude: String(existing.longitude),
          isActive: existing.isActive,
        }
      : blank,
  );
  const v = form.values;
  const lat = Number(v.latitude);
  const lng = Number(v.longitude);
  const placeable = v.latitude.trim() !== "" && v.longitude.trim() !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const num = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));
      const body = {
        code: v.code.trim().toUpperCase() || null,
        name: v.name.trim() || null,
        city: v.city.trim() || null,
        country: v.country.trim() || null,
        type: v.type || null,
        latitude: num(v.latitude),
        longitude: num(v.longitude),
        isActive: v.isActive,
      };
      const saved = existing ? await api.put<Airport>(`/api/airports/${existing.id}`, body) : await api.post<Airport>("/api/airports", body);
      onSaved(saved, !existing);
    });
  };

  return (
    <Modal open={airport !== null} onClose={() => !form.submitting && onClose()} title={existing ? `Edit ${existing.code}` : "Add an airport or heliport"} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <TextField
            label="Code"
            value={v.code}
            onValue={(x) => form.set("code", x.toUpperCase())}
            error={form.errors.code}
            hint="IATA or ICAO"
            maxLength={4}
            autoComplete="off"
          />
          <TextField label="Name" value={v.name} onValue={(x) => form.set("name", x)} error={form.errors.name} autoComplete="off" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="City" value={v.city} onValue={(x) => form.set("city", x)} error={form.errors.city} autoComplete="off" />
          <TextField label="Country" value={v.country} onValue={(x) => form.set("country", x)} error={form.errors.country} autoComplete="off" />
          <SelectField label="Type" placeholder="Choose one" value={v.type} onValue={(x) => form.set("type", x as AirportType)} options={options(airportType)} error={form.errors.type} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_minmax(0,1.3fr)]">
          <TextField
            label="Latitude"
            inputMode="decimal"
            value={v.latitude}
            onValue={(x) => form.set("latitude", x)}
            error={form.errors.latitude}
            hint="North is positive"
            placeholder="14.5086"
          />
          <TextField
            label="Longitude"
            inputMode="decimal"
            value={v.longitude}
            onValue={(x) => form.set("longitude", x)}
            error={form.errors.longitude}
            hint="East is positive"
            placeholder="121.0194"
          />
          <div className="overflow-hidden rounded-[var(--radius-control)] border border-rule bg-sea" aria-live="polite">
            {placeable ? (
              <ChartMap
                airports={[{ code: v.code || "NEW", name: v.name, type: (v.type || "AIRPORT") as AirportType, lng, lat, emphasis: true, label: true }]}
                fit={[[lng, lat]]}
                minSpan={4}
                width={300}
                height={150}
                graticuleLabels={false}
                className="block h-auto w-full"
                label={`Map preview of ${v.code || "the new airport"} at the coordinates entered`}
              />
            ) : (
              <p className="flex h-full min-h-24 items-center px-3 text-[0.8125rem] text-ink-3">Enter the coordinates to check the pin on a map.</p>
            )}
          </div>
        </div>
        <CheckboxField
          label="Customers can fly here"
          description="Untick to hide it from search and booking. Aircraft already based here stay put."
          checked={v.isActive}
          onChange={(x) => form.set("isActive", x)}
        />
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save changes" : "Add airport"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
