"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useApi, useDebounced } from "@/lib/hooks";
import { aircraftStatus, categoryLabel, options } from "@/lib/labels";
import { peso } from "@/lib/format";
import type { Aircraft, Owner, Paged } from "@/lib/types";
import { AircraftVisual } from "../aircraft-visual";
import { Badge, ButtonLink, DataTable, ErrorBlock, FilterSelect, PageHeader, Pager, Panel, SearchInput, Toolbar, type Column } from "../ui";

/** The fleet list in the operator portal (their own aircraft) and the admin portal (every aircraft). */
export function AircraftTable({ admin, basePath }: { admin?: boolean; basePath: string }) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [ownerId, setOwnerId] = useState(admin ? (params.get("owner") ?? "") : "");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<Aircraft>>("/api/aircraft/manage", { search: q, category, status, ownerId, page, pageSize: 20 });
  const owners = useApi<Paged<Owner>>(admin ? "/api/owners" : null, { pageSize: 100 });
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<Aircraft>[] = [
    {
      key: "aircraft",
      header: "Aircraft",
      cell: (a) => (
        <Link href={`${basePath}/${a.id}`} className="group flex items-center gap-3">
          <span className="relative block aspect-2/1 w-19 shrink-0 overflow-hidden rounded-[10px] ring-1 ring-rule">
            <AircraftVisual aircraft={a} sizes="5rem" className="absolute inset-0 h-full w-full" />
          </span>
          <span>
            <span className="block font-semibold group-hover:text-blue group-hover:underline">{a.model}</span>
            <span className="code text-[0.8125rem] text-ink-3">{a.registrationNo}</span>
          </span>
        </Link>
      ),
    },
    ...(admin ? [{ key: "operator", header: "Operator", cell: (a: Aircraft) => a.operatorName }] : []),
    { key: "category", header: "Type", cell: (a) => categoryLabel[a.category] },
    {
      key: "base",
      header: "Home base",
      cell: (a) => (
        <span>
          <span className="code font-semibold">{a.homeAirport.code}</span> <span className="text-ink-2">{a.homeAirport.city}</span>
        </span>
      ),
    },
    { key: "seats", header: "Seats", align: "right", cell: (a) => <span>{a.seatCapacity}</span> },
    { key: "rate", header: "Per hour", align: "right", cell: (a) => <span className="whitespace-nowrap">{peso(a.hourlyRate)}</span> },
    {
      key: "crew",
      header: "Pilots / crew",
      align: "right",
      cell: (a) => (
        <span className={a.pilotCount === 0 ? "font-semibold text-danger " : ""}>
          {a.pilotCount} / {a.crewCount}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <div className="min-w-36">
          <Badge tone={aircraftStatus[a.status].tone}>{aircraftStatus[a.status].label}</Badge>
          {a.status === "ACTIVE" &&
            (a.isBookable ? (
              <p className="mt-1 text-[0.75rem] text-ok">Open for booking</p>
            ) : (
              <p className="mt-1 max-w-[16rem] text-[0.75rem] leading-snug text-warn">{a.bookabilityIssues[0]}</p>
            ))}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Aircraft"
        description={admin ? "Every aircraft listed on FLYNX, with its operator and whether customers can book it." : "Your fleet. An aircraft is open for booking when it's active, you're verified and it has a pilot with a valid licence."}
        actions={<ButtonLink icon="plus" href={`${basePath}/new`}>Add aircraft</ButtonLink>}
      />
      <Panel flush>
        <Toolbar>
          <SearchInput
            value={search}
            onValue={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder={admin ? "Model, tail number or operator" : "Model or tail number"}
            className={admin ? "w-full sm:w-80" : "w-full sm:w-64"}
          />
          <FilterSelect label="Type" allLabel="All types" value={category} onValue={filter(setCategory)} options={options(categoryLabel)} />
          <FilterSelect label="Status" allLabel="Any status" value={status} onValue={filter(setStatus)} options={options(aircraftStatus)} />
          {admin && (
            <FilterSelect
              label="Operator"
              allLabel="All operators"
              value={ownerId}
              onValue={filter(setOwnerId)}
              options={(owners.data?.items ?? []).map((o) => ({ value: o.id, label: o.companyName ?? o.fullName }))}
            />
          )}
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable
              caption="Aircraft"
              rows={rows?.items}
              columns={columns}
              rowKey={(a) => a.id}
              loading={list.loading}
              empty={search || category || status || ownerId ? "No aircraft match these filters." : "No aircraft yet. Add your first one to start taking bookings."}
            />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
    </>
  );
}
