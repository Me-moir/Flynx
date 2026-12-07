"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { dateTime, peso, shortDate, todayPh } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { options, reservationStatus } from "@/lib/labels";
import type { Aircraft, Paged, Reservation } from "@/lib/types";
import { Badge, controlClass, controlState, cx, DataTable, DateRange, ErrorBlock, FilterSelect, PageHeader, Pager, Panel, SearchInput, Toolbar, type Column } from "../ui";

const sorts = [
  { value: "depart_asc", label: "Departure, soonest first" },
  { value: "", label: "Departure, latest first" },
  { value: "created_desc", label: "Newest bookings" },
  { value: "amount_desc", label: "Highest value" },
];

/** Bookings on the operator's aircraft (operator portal) or on every aircraft (admin portal). */
export function ReservationsTable({ admin, basePath }: { admin?: boolean; basePath: string }) {
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [aircraftId, setAircraftId] = useState(params.get("aircraft") ?? "");
  const [sort, setSort] = useState("depart_asc");
  // Start on what is coming up; clear the date to see past bookings too.
  const [from, setFrom] = useState(() => (params.get("aircraft") || params.get("status") ? "" : todayPh()));
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<Reservation>>("/api/reservations", { status, aircraftId, sort, from, to, search: q, page, pageSize: 20 });
  const fleet = useApi<Paged<Aircraft>>("/api/aircraft/manage", { pageSize: 100 });
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<Reservation>[] = [
    {
      key: "ref",
      header: "Booking",
      cell: (r) => (
        <div>
          <Link href={`${basePath}/${r.id}`} className="code font-semibold text-blue hover:underline">
            {r.bookingRef}
          </Link>
          <p className="text-[0.75rem] text-ink-3">Booked {shortDate(r.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "route",
      header: "Route and departure",
      cell: (r) => (
        <div className="min-w-48">
          <p className="font-semibold">
            <span className="code">{r.origin.code}</span> to <span className="code">{r.destination.code}</span>
            {r.tripType === "ROUND_TRIP" && <span className="font-normal text-ink-3"> and back</span>}
          </p>
          <p className="whitespace-nowrap text-[0.8125rem] text-ink-2">{dateTime(r.departAt)}</p>
        </div>
      ),
    },
    {
      key: "aircraft",
      header: "Aircraft",
      cell: (r) => (
        <div>
          <p className="code font-semibold">{r.aircraft.registrationNo}</p>
          <p className="text-[0.8125rem] text-ink-3">{admin ? r.aircraft.operatorName : r.aircraft.model}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (r) => (
        <div>
          <p>{r.customer.fullName}</p>
          <p className="text-[0.8125rem] text-ink-3">
            {r.paxCount} {r.paxCount === 1 ? "passenger" : "passengers"}
          </p>
        </div>
      ),
    },
    { key: "total", header: "Total", align: "right", cell: (r) => <span className="whitespace-nowrap font-semibold">{peso(r.totalAmount)}</span> },
    { key: "status", header: "Status", cell: (r) => <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge> },
  ];

  return (
    <>
      <PageHeader
        title="Bookings"
        description={
          admin ? "Every booking on FLYNX. Open one to reschedule it, mark it as flown or cancel it." : "Bookings on your aircraft. Open one to see the passenger list, reschedule it or mark it as flown."
        }
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Reference, customer, tail or airport" className="w-full sm:w-80" />
          <FilterSelect label="Status" allLabel="Any status" value={status} onValue={filter(setStatus)} options={options(reservationStatus)} />
          <FilterSelect
            label="Aircraft"
            allLabel="All aircraft"
            value={aircraftId}
            onValue={filter(setAircraftId)}
            options={(fleet.data?.items ?? []).map((a) => ({ value: a.id, label: `${a.registrationNo} ${a.model}` }))}
          />
          <DateRange label="Departing from" from={from} to={to} onFrom={filter(setFrom)} onTo={filter(setTo)} />
          <div className="relative ml-auto max-w-full">
            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) => filter(setSort)(e.target.value)}
              className={cx(controlClass, controlState(false), "h-9 max-w-full cursor-pointer appearance-none rounded-full pl-3.5 pr-8 text-sm")}
            >
              {sorts.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
          </div>
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Bookings" rows={rows?.items} columns={columns} rowKey={(r) => r.id} loading={list.loading} empty="No bookings match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
    </>
  );
}
