"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, DateRange, ErrorBlock, FilterSelect, PageHeader, PageTitle, Pager, Panel, SearchInput, Toolbar, type Column } from "@/components/ui";
import { dateTime } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import type { AuditLog, Paged } from "@/lib/types";

/** "PAYMENT_REFUNDED_BY_ADMIN" → "Payment refunded by admin". */
const humanAction = (action: string) => {
  const words = action.toLowerCase().split("_").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const entityNames: Record<string, string> = {
  TopupWallet: "Wallet",
  LiveFlightData: "Live flight",
  SubscriptionTier: "Membership tier",
  RewardRule: "Points rule",
  Reward: "Points entry",
  CrewMember: "Crew member",
  User: "Account",
  Owner: "Operator",
};

/** "CrewMember" → "Crew member", with friendlier names for a few. */
const humanEntity = (type: string) => entityNames[type] ?? type.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/ ([A-Z])/g, (_, c: string) => ` ${c.toLowerCase()}`);

/** Where an entry's record can be opened in the admin portal. */
const recordHref = (log: AuditLog) => {
  if (!log.entityId) return null;
  if (log.entityType === "Reservation") return `/admin/reservations/${log.entityId}`;
  if (log.entityType === "Aircraft") return `/admin/aircraft/${log.entityId}`;
  return null;
};

/** The details column holds JSON written by the API: read it as "key: value" pairs (null when it isn't an object). */
function detailPairs(json: string): [string, string][] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return Object.entries(parsed as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => {
      const key = k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
      const text = typeof v === "object" ? JSON.stringify(v) : String(v);
      return [key, enumKey.test(key) && /^[A-Z][A-Z_]*$/.test(text) ? sentenceCase(text) : text];
    });
}

/** Status, role and similar values arrive as API enums (CABIN_CREW); codes and booking references are left alone. */
const enumKey = /(^|\s)(role|status|type|method|purpose|by|category)$/;
const sentenceCase = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

function Details({ json }: { json?: string | null }) {
  if (!json) return <span className="text-ink-3">None</span>;
  const pairs = detailPairs(json);
  if (!pairs) return <span className="break-all text-ink-2">{json}</span>;
  if (pairs.length === 0) return <span className="text-ink-3">None</span>;
  return (
    <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[0.8125rem]">
      {pairs.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="min-w-0 wrap-break-word text-ink-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Every change made through FLYNX, newest first (NFR: accountability). */
export default function AdminAuditLogsPage() {
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim(), 300);
  const list = useApi<Paged<AuditLog>>("/api/audit-logs", { search: q, entityType, from, to, page, pageSize: 50 });
  const types = useApi<string[]>("/api/audit-logs/entity-types");
  const rows = list.data ?? list.previous;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const columns: Column<AuditLog>[] = [
    { key: "when", header: "When", cell: (l) => <span className="whitespace-nowrap text-ink-2">{dateTime(l.createdAt)}</span> },
    {
      key: "who",
      header: "Who",
      cell: (l) => (
        <div>
          <p className={l.userId ? "font-semibold" : "text-ink-3"}>{l.userName ?? "System"}</p>
          {l.ipAddress && <p className="text-[0.75rem] text-ink-3">{l.ipAddress}</p>}
        </div>
      ),
    },
    { key: "action", header: "What happened", cell: (l) => <span className="font-semibold">{humanAction(l.action)}</span> },
    {
      key: "record",
      header: "Record",
      cell: (l) => {
        const href = recordHref(l);
        const id = l.entityId ? <span className="code text-[0.75rem]">{l.entityId.slice(0, 8)}</span> : null;
        return (
          <div>
            <p>{humanEntity(l.entityType)}</p>
            {href ? (
              <Link href={href} className="text-blue hover:underline" title={l.entityId ?? undefined}>
                {id}
              </Link>
            ) : (
              <span className="text-ink-3" title={l.entityId ?? undefined}>
                {id}
              </span>
            )}
          </div>
        );
      },
    },
    { key: "details", header: "Details", cell: (l) => <Details json={l.details} /> },
  ];

  return (
    <>
      <PageTitle title="Audit log" />
      <PageHeader
        title="Audit log"
        description="Every change made in FLYNX: who made it, when, and to which record. Entries can't be edited or deleted."
      />
      <Panel flush>
        <Toolbar>
          <SearchInput value={search} onValue={filter(setSearch)} placeholder="Action, email, record or detail" className="w-full sm:w-72" />
          <FilterSelect
            label="Record type"
            allLabel="All records"
            value={entityType}
            onValue={filter(setEntityType)}
            options={(types.data ?? []).map((t) => ({ value: t, label: humanEntity(t) }))}
          />
          <DateRange label="From" from={from} to={to} onFrom={filter(setFrom)} onTo={filter(setTo)} />
        </Toolbar>
        {list.error ? (
          <div className="p-5">
            <ErrorBlock message={list.error.message} onRetry={list.reload} />
          </div>
        ) : (
          <>
            <DataTable caption="Audit log" rows={rows?.items} columns={columns} rowKey={(l) => l.id} loading={list.loading} empty="No entries match these filters." />
            {rows && <Pager page={rows.page} pageSize={rows.pageSize} total={rows.totalCount} onPage={setPage} />}
          </>
        )}
      </Panel>
    </>
  );
}
