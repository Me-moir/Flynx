"use client";

import { Pencil, Plus, Trash } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, toApiError } from "@/lib/api";
import { dateTime, time } from "@/lib/format";
import { useApi, useForm } from "@/lib/hooks";
import { flightStatus, options } from "@/lib/labels";
import type { Aircraft, FlightStatus, LiveFlightData, LiveStatus, Paged, Reservation } from "@/lib/types";
import { ChartMap, type MapPoint, type MapRoute } from "../chart-map";
import { ConfirmButton, Modal } from "../modal";
import { useToast } from "../toast";
import { Badge, Button, DataTable, EmptyState, ErrorBlock, FilterSelect, FormError, LoadingBlock, PageHeader, Pager, Panel, SelectField, TextField, Toolbar, type Column } from "../ui";

const PH_FRAME: [number, number][] = [
  [117.2, 5.2],
  [126.6, 20.4],
];

interface Prefill {
  aircraftId: string;
  reservationId: string;
  status?: LiveStatus;
}

/**
 * Live flights (FR-32, FR-33): what is flying or about to, on one chart, plus the position reports behind it.
 * Positions come from the flight simulator; operators can post their own (MANUAL) reports at any time.
 */
export function LiveManager({ admin, bookingsPath }: { admin?: boolean; bookingsPath: string }) {
  const toast = useToast();
  const active = useApi<LiveStatus[]>("/api/live-flights/active", undefined, { refreshMs: 15000 });
  const [aircraftId, setAircraftId] = useState("");
  const [status, setStatus] = useState("");
  // Operator reports by default: the simulator writes a row every 30 seconds per flight.
  const [source, setSource] = useState("MANUAL");
  const [page, setPage] = useState(1);
  const reports = useApi<Paged<LiveFlightData>>("/api/live-flights", { aircraftId, flightStatus: status, source, page, pageSize: 15 });
  const fleet = useApi<Paged<Aircraft>>("/api/aircraft/manage", { pageSize: 100 });
  const [editing, setEditing] = useState<LiveFlightData | Prefill | "new" | null>(null);
  const [busy, setBusy] = useState<"demo" | "tick" | null>(null);
  const rows = reports.data ?? reports.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const flights = active.data ?? [];
  const flying = flights.filter((f) => f.latitude != null && f.longitude != null && (f.flightStatus === "IN_FLIGHT" || f.flightStatus === "DELAYED"));
  const airportMap = new Map<string, MapPoint>();
  for (const f of flights)
    for (const a of [f.legOrigin, f.legDestination])
      airportMap.set(a.code, { code: a.code, type: a.type, lng: Number(a.longitude), lat: Number(a.latitude), emphasis: true });
  // Frame the Philippines, widened to include any flight that leaves it (Hong Kong, Singapore).
  const fit: [number, number][] = [...PH_FRAME, ...[...airportMap.values()].map((a) => [a.lng, a.lat] as [number, number])];
  const routes: MapRoute[] = flights.map((f) => ({
    id: f.reservationId,
    from: [Number(f.legOrigin.longitude), Number(f.legOrigin.latitude)],
    to: [Number(f.legDestination.longitude), Number(f.legDestination.latitude)],
    style: f.flightStatus === "IN_FLIGHT" || f.flightStatus === "DELAYED" ? "booked" : "faint",
  }));

  const refreshAll = () => {
    active.reload();
    reports.reload();
  };

  const runAdmin = async (kind: "demo" | "tick") => {
    setBusy(kind);
    try {
      if (kind === "demo") {
        await api.post("/api/live-flights/demo-flight");
        toast.show("Demo flight is in the air. It appears on the map in a moment.");
      } else {
        const result = await api.post<{ written: number }>("/api/live-flights/simulate-tick");
        toast.show(result.written === 1 ? "Simulator wrote 1 position." : `Simulator wrote ${result.written} positions.`);
      }
      refreshAll();
    } catch (e) {
      toast.show(toApiError(e).message, "error");
    } finally {
      setBusy(null);
    }
  };

  const columns: Column<LiveFlightData>[] = [
    { key: "time", header: "Reported", cell: (d) => <span className="whitespace-nowrap tnum">{dateTime(d.updatedAt)}</span> },
    {
      key: "aircraft",
      header: "Aircraft and booking",
      cell: (d) => (
        <div>
          <p>
            <span className="code font-bold">{d.registrationNo}</span> <span className="text-ink-2">{d.aircraftModel}</span>
          </p>
          {d.bookingRef && d.reservationId && (
            <Link href={`${bookingsPath}/${d.reservationId}`} className="code text-[0.8125rem] text-blue hover:underline">
              {d.bookingRef}
            </Link>
          )}
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (d) => <Badge tone={flightStatus[d.flightStatus].tone}>{flightStatus[d.flightStatus].label}</Badge> },
    {
      key: "position",
      header: "Position",
      cell: (d) =>
        d.latitude != null && d.longitude != null ? (
          <span className="whitespace-nowrap tnum">
            {Number(d.latitude).toFixed(3)}, {Number(d.longitude).toFixed(3)}
          </span>
        ) : (
          <span className="text-ink-3">On the ground</span>
        ),
    },
    {
      key: "data",
      header: "Altitude, speed, heading",
      cell: (d) => (
        <span className="whitespace-nowrap tnum text-ink-2">
          {[d.altitudeFt != null ? `${d.altitudeFt.toLocaleString("en-PH")} ft` : null, d.groundSpeedKts != null ? `${d.groundSpeedKts} kt` : null, d.headingDeg != null ? `${d.headingDeg}°` : null]
            .filter(Boolean)
            .join(", ") || "None"}
        </span>
      ),
    },
    { key: "source", header: "Source", cell: (d) => <span className="text-ink-2">{d.source === "MANUAL" ? "Operator" : d.source === "SIMULATOR" ? "Simulator" : d.source}</span> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (d) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(d)}>
            <Pencil className="size-4" aria-hidden /> Edit
          </Button>
          <ConfirmButton
            label={<span className="sr-only">Delete report</span>}
            icon={<Trash className="size-4" aria-hidden />}
            variant="ghost"
            title="Delete this position report?"
            body={<p>Customers tracking the flight will see the previous report instead.</p>}
            confirmLabel="Delete report"
            onConfirm={async () => {
              await api.del(`/api/live-flights/${d.id}`);
              toast.show("Position report deleted.");
              refreshAll();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Live flights"
        description="Flights in the air now or leaving in the next 12 hours. Positions refresh every 15 seconds."
        actions={
          <>
            {admin && (
              <>
                <Button variant="secondary" loading={busy === "tick"} onClick={() => void runAdmin("tick")}>
                  Run the simulator now
                </Button>
                <Button variant="secondary" loading={busy === "demo"} onClick={() => void runAdmin("demo")}>
                  Start a demo flight
                </Button>
              </>
            )}
            <Button onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden /> Post a position report
            </Button>
          </>
        }
      />

      <div className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <figure className="overflow-hidden rounded-panel border border-rule bg-surface">
          <ChartMap
            airports={[...airportMap.values()]}
            routes={routes}
            planes={flying.map((f) => ({ id: f.reservationId, lng: f.longitude!, lat: f.latitude!, heading: f.headingDeg, label: f.aircraft.registrationNo }))}
            fit={fit}
            width={760}
            height={820}
            className="block h-auto w-full"
            label={`Operations chart with ${flying.length} aircraft in the air`}
          />
          <figcaption className="border-t border-rule px-5 py-3 text-[0.8125rem] text-ink-3">
            Solid lines are flights in the air; faint lines are departures in the next 12 hours.
          </figcaption>
        </figure>

        <Panel title="Flights" description={active.data ? `${flying.length} in the air, ${flights.length - flying.length} on the ground` : undefined} flush>
          {active.error ? (
            <div className="p-5">
              <ErrorBlock message={active.error.message} onRetry={active.reload} />
            </div>
          ) : !active.data ? (
            <LoadingBlock lines={6} className="px-5" />
          ) : flights.length === 0 ? (
            <div className="p-5">
              <EmptyState title="Nothing flying right now">
                Confirmed flights show up here from 12 hours before departure.{admin ? " Start a demo flight to see live tracking in action." : ""}
              </EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-rule/70">
              {flights.map((f) => (
                <li key={`${f.reservationId}-${f.leg}`} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">
                        <span className="code">{f.legOrigin.code}</span> to <span className="code">{f.legDestination.code}</span>
                        <span className="ml-2 font-normal text-ink-3">{f.leg === 2 ? "return leg" : ""}</span>
                      </p>
                      <p className="text-[0.8125rem] text-ink-2">
                        <span className="code">{f.aircraft.registrationNo}</span>,{" "}
                        <Link href={`${bookingsPath}/${f.reservationId}`} className="code text-blue hover:underline">
                          {f.bookingRef}
                        </Link>
                        , departs {time(f.legDepartAt)}, lands {time(f.legArrivalAt)}
                      </p>
                      <p className="mt-0.5 text-[0.8125rem] text-ink-3">{f.message}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={flightStatus[f.flightStatus].tone}>{flightStatus[f.flightStatus].label}</Badge>
                      <Button size="sm" variant="ghost" onClick={() => setEditing({ aircraftId: f.aircraft.id, reservationId: f.reservationId, status: f })}>
                        Post update
                      </Button>
                    </div>
                  </div>
                  {(f.flightStatus === "IN_FLIGHT" || f.flightStatus === "DELAYED") && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.08]" aria-label={`${Math.round(f.progressPercent)}% of the way`}>
                      <div className="h-full rounded-full bg-magenta" style={{ width: `${Math.min(100, Math.max(2, f.progressPercent))}%` }} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Position reports" description="Every stored position, newest first. A report from the operator replaces the simulated position that customers see for the next 15 minutes." flush>
        <Toolbar>
          <FilterSelect
            label="Aircraft"
            allLabel="All aircraft"
            value={aircraftId}
            onValue={filter(setAircraftId)}
            options={(fleet.data?.items ?? []).map((a) => ({ value: a.id, label: `${a.registrationNo} ${a.model}` }))}
          />
          <FilterSelect label="Status" allLabel="Any status" value={status} onValue={filter(setStatus)} options={options(flightStatus)} />
          <FilterSelect
            label="Source"
            allLabel="Any source"
            value={source}
            onValue={filter(setSource)}
            options={[
              { value: "MANUAL", label: "Operator" },
              { value: "SIMULATOR", label: "Simulator" },
            ]}
          />
        </Toolbar>
        {reports.error ? (
          <div className="p-5">
            <ErrorBlock message={reports.error.message} onRetry={reports.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Position reports" rows={rows?.items} columns={columns} rowKey={(d) => d.id} loading={reports.loading} empty={source === "MANUAL" ? "No reports from the operator yet. The simulator's positions are under Any source." : "No position reports match these filters."} />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>

      <PositionDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : "id" in editing ? editing.id : `pre-${editing.reservationId}`}
        target={editing}
        admin={admin}
        fleet={fleet.data?.items ?? []}
        onClose={() => setEditing(null)}
        onSaved={(created) => {
          setEditing(null);
          toast.show(created ? "Position report posted. Customers tracking the flight see it within 15 seconds." : "Position report saved.");
          refreshAll();
        }}
      />
    </>
  );
}

interface PositionValues {
  aircraftId: string;
  reservationId: string;
  source: string;
  flightStatus: FlightStatus;
  latitude: string;
  longitude: string;
  altitudeFt: string;
  groundSpeedKts: string;
  headingDeg: string;
}

const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));

function initialValues(target: LiveFlightData | Prefill | "new" | null): PositionValues {
  if (target && target !== "new" && "id" in target)
    return {
      aircraftId: target.aircraftId,
      reservationId: target.reservationId ?? "",
      source: target.source,
      flightStatus: target.flightStatus,
      latitude: str(target.latitude),
      longitude: str(target.longitude),
      altitudeFt: str(target.altitudeFt),
      groundSpeedKts: str(target.groundSpeedKts),
      headingDeg: str(target.headingDeg),
    };
  const s = target && target !== "new" ? target.status : undefined;
  return {
    aircraftId: target && target !== "new" ? target.aircraftId : "",
    reservationId: target && target !== "new" ? target.reservationId : "",
    source: "MANUAL",
    flightStatus: s?.flightStatus ?? "IN_FLIGHT",
    latitude: str(s?.latitude),
    longitude: str(s?.longitude),
    altitudeFt: str(s?.altitudeFt),
    groundSpeedKts: str(s?.groundSpeedKts),
    headingDeg: str(s?.headingDeg),
  };
}

function PositionDialog({
  target,
  admin,
  fleet,
  onClose,
  onSaved,
}: {
  target: LiveFlightData | Prefill | "new" | null;
  admin?: boolean;
  fleet: Aircraft[];
  onClose: () => void;
  onSaved: (created: boolean) => void;
}) {
  const existing = target && target !== "new" && "id" in target ? target : null;
  const form = useForm<PositionValues>(initialValues(target));
  const v = form.values;
  // Bookings this report can belong to: confirmed flights of the chosen aircraft from yesterday onwards.
  const [yesterday] = useState(() => new Date(Date.now() - 86_400_000 + 8 * 3600_000).toISOString().slice(0, 10)); // in Philippine time
  const bookings = useApi<Paged<Reservation>>(v.aircraftId ? "/api/reservations" : null, {
    aircraftId: v.aircraftId,
    status: "CONFIRMED",
    from: yesterday,
    sort: "depart_asc",
    pageSize: 30,
  });
  const airborne = v.flightStatus === "IN_FLIGHT" || v.flightStatus === "DELAYED";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const body = {
        aircraftId: v.aircraftId || null,
        reservationId: v.reservationId || null,
        source: admin ? v.source : "MANUAL",
        flightStatus: v.flightStatus,
        latitude: numOrNull(v.latitude),
        longitude: numOrNull(v.longitude),
        altitudeFt: numOrNull(v.altitudeFt),
        groundSpeedKts: numOrNull(v.groundSpeedKts),
        headingDeg: numOrNull(v.headingDeg),
      };
      if (existing) await api.put(`/api/live-flights/${existing.id}`, body);
      else await api.post("/api/live-flights", body);
      onSaved(!existing);
    });
  };

  return (
    <Modal
      open={target !== null}
      onClose={() => !form.submitting && onClose()}
      title={existing ? "Edit position report" : "Post a position report"}
      description="Use this when the simulator is wrong or the flight has changed: a delay, a diversion or an early landing."
      size="lg"
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Aircraft"
            placeholder="Choose an aircraft"
            value={v.aircraftId}
            onValue={(x) => {
              form.set("aircraftId", x);
              form.set("reservationId", "");
            }}
            options={fleet.map((a) => ({ value: a.id, label: `${a.registrationNo} ${a.model}` }))}
            error={form.errors.aircraftId}
          />
          <SelectField
            label="Booking"
            optional
            placeholder={v.aircraftId ? "Not linked to a booking" : "Choose the aircraft first"}
            value={v.reservationId}
            onValue={(x) => form.set("reservationId", x)}
            options={(bookings.data?.items ?? []).map((r) => ({ value: r.id, label: `${r.bookingRef}: ${r.origin.code} to ${r.destination.code}, ${dateTime(r.departAt)}` }))}
            error={form.errors.reservationId}
            disabled={!v.aircraftId}
          />
          <SelectField
            label="Flight status"
            value={v.flightStatus}
            onValue={(x) => form.set("flightStatus", x as FlightStatus)}
            options={options(flightStatus)}
            error={form.errors.flightStatus}
          />
          {admin ? (
            <SelectField
              label="Source"
              value={v.source}
              onValue={(x) => form.set("source", x)}
              options={[
                { value: "MANUAL", label: "Operator (manual)" },
                { value: "SIMULATOR", label: "Simulator" },
                { value: "OPENSKY", label: "OpenSky" },
                { value: "KAYAK", label: "Kayak" },
              ]}
              error={form.errors.source}
            />
          ) : (
            <div />
          )}
        </div>
        <fieldset className="grid gap-4 sm:grid-cols-5">
          <legend className="mb-2 text-[0.8125rem] font-bold">
            Position {airborne ? "" : <span className="font-normal text-ink-3">(optional on the ground)</span>}
          </legend>
          <TextField label="Latitude" type="number" step="0.0001" inputMode="decimal" value={v.latitude} onValue={(x) => form.set("latitude", x)} error={form.errors.latitude} placeholder="14.5086" />
          <TextField label="Longitude" type="number" step="0.0001" inputMode="decimal" value={v.longitude} onValue={(x) => form.set("longitude", x)} error={form.errors.longitude} placeholder="121.0194" />
          <TextField label="Altitude (ft)" type="number" inputMode="numeric" value={v.altitudeFt} onValue={(x) => form.set("altitudeFt", x)} error={form.errors.altitudeFt} />
          <TextField label="Speed (kt)" type="number" inputMode="numeric" value={v.groundSpeedKts} onValue={(x) => form.set("groundSpeedKts", x)} error={form.errors.groundSpeedKts} />
          <TextField label="Heading (°)" type="number" inputMode="numeric" value={v.headingDeg} onValue={(x) => form.set("headingDeg", x)} error={form.errors.headingDeg} />
        </fieldset>
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {existing ? "Save report" : "Post report"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
