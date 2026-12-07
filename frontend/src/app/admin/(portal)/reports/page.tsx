"use client";

import { Download, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { HorizontalBars } from "@/components/charts";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  DataTable,
  DateRange,
  ErrorBlock,
  FilterSelect,
  LoadingBlock,
  PageHeader,
  PageTitle,
  Panel,
  StatStrip,
  Tabs,
  Toolbar,
  type Column,
} from "@/components/ui";
import { downloadFile, toApiError, type Query } from "@/lib/api";
import { PH_TZ, num, peso, plainDate, todayPh } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { categoryLabel, options, paymentMethod, paymentPurpose, paymentStatus } from "@/lib/labels";
import type { Owner, Paged, ReportEnvelope, RouteReportRow, SalesReportRow, UtilizationReportRow } from "@/lib/types";

type ReportKind = "sales" | "routes" | "utilization";

const reports: { value: ReportKind; label: string; description: string }[] = [
  { value: "sales", label: "Sales", description: "Every payment made in the period, with refunds and what FLYNX kept." },
  { value: "routes", label: "Routes", description: "Confirmed and flown bookings by route, for flights departing in the period." },
  { value: "utilization", label: "Fleet use", description: "How much of the period each aircraft spent committed to charters, and what it earned." },
];

/** A Philippine date `days` before today, as YYYY-MM-DD. */
function daysAgo(days: number) {
  const d = new Date(`${todayPh()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const presets = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
];

export default function AdminReportsPage() {
  return (
    <>
      <PageTitle title="Reports" />
      <Suspense fallback={<LoadingBlock lines={10} />}>
        <Reports />
      </Suspense>
    </>
  );
}

function Reports() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = (params.get("report") as ReportKind | null) ?? "sales";
  const [kind, setKind] = useState<ReportKind>(reports.some((r) => r.value === initial) ? initial : "sales");
  const [from, setFrom] = useState(daysAgo(kind === "routes" ? 89 : 29));
  const [to, setTo] = useState(todayPh());
  const [purpose, setPurpose] = useState("");
  const [status, setStatus] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [downloading, setDownloading] = useState(false);
  const toast = useToast();
  const owners = useApi<Paged<Owner>>(kind === "utilization" ? "/api/owners" : null, { pageSize: 100 });

  const query: Query =
    kind === "sales" ? { from, to, purpose, status } : kind === "utilization" ? { from, to, ownerId } : { from, to };
  const meta = reports.find((r) => r.value === kind)!;
  const preset = presets.find((p) => to === todayPh() && from === daysAgo(Number(p.value) - 1))?.value ?? "";

  const choose = (next: ReportKind) => {
    setKind(next);
    router.replace(`/admin/reports?report=${next}`, { scroll: false });
  };

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/api/reports/${kind}`, { ...query, format: "csv" });
    } catch (e) {
      toast.show(toApiError(e).message, "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Choose a report and a period. Dates are Philippine dates, and each report can be downloaded as a CSV for Excel."
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Print
            </Button>
            <Button onClick={download} loading={downloading}>
              <Download className="size-4" aria-hidden /> Download CSV
            </Button>
          </>
        }
      />
      <div className="no-print">
        <Tabs label="Report" value={kind} onChange={choose} tabs={reports.map((r) => ({ value: r.value, label: r.label }))} />
      </div>
      <div className="mt-5 space-y-6">
        <Panel flush>
          <Toolbar>
            <DateRange label="From" from={from} to={to} onFrom={setFrom} onTo={setTo} />
            <FilterSelect
              label="Period"
              allLabel="Custom period"
              value={preset}
              onValue={(v) => {
                if (!v) return;
                setFrom(daysAgo(Number(v) - 1));
                setTo(todayPh());
              }}
              options={presets}
            />
            {kind === "sales" && (
              <>
                <FilterSelect label="Purpose" allLabel="Anything" value={purpose} onValue={setPurpose} options={options(paymentPurpose)} />
                <FilterSelect label="Status" allLabel="Any status" value={status} onValue={setStatus} options={options(paymentStatus)} />
              </>
            )}
            {kind === "utilization" && (
              <FilterSelect
                label="Operator"
                allLabel="All operators"
                value={ownerId}
                onValue={setOwnerId}
                options={(owners.data?.items ?? []).map((o) => ({ value: o.id, label: o.companyName ?? o.fullName }))}
              />
            )}
          </Toolbar>
          <p className="px-5 py-3 text-[0.8125rem] text-ink-3">
            {meta.description} {from && to ? `${plainDate(from)} to ${plainDate(to)}.` : ""}
          </p>
        </Panel>
        {kind === "sales" && <SalesReport query={query} />}
        {kind === "routes" && <RoutesReport query={query} />}
        {kind === "utilization" && <UtilizationReport query={query} />}
      </div>
    </>
  );
}

function useReport<T>(kind: ReportKind, query: Query) {
  return useApi<ReportEnvelope<T>>(`/api/reports/${kind}`, query);
}

// ---------------------------------------------------------------- sales

const reportDate = new Intl.DateTimeFormat("en-PH", { timeZone: PH_TZ, month: "short", day: "numeric", year: "numeric" });

const salesColumns: Column<SalesReportRow>[] = [
  { key: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap text-ink-2">{reportDate.format(new Date(r.date))}</span> },
  { key: "ref", header: "Reference", cell: (r) => <span className="code whitespace-nowrap text-[0.8125rem]">{r.gatewayRef || "None"}</span> },
  { key: "customer", header: "Customer", cell: (r) => <span className="whitespace-nowrap">{r.customer}</span> },
  {
    key: "for",
    header: "For",
    cell: (r) => (
      <div className="whitespace-nowrap">
        <p>{paymentPurpose[r.purpose]}</p>
        <p className="text-[0.8125rem] text-ink-3">
          {paymentMethod[r.method]}
          {r.bookingRef && (
            <>
              , <span className="code">{r.bookingRef}</span>
            </>
          )}
        </p>
      </div>
    ),
  },
  { key: "status", header: "Status", cell: (r) => <Badge tone={paymentStatus[r.status].tone}>{paymentStatus[r.status].label}</Badge> },
  { key: "amount", header: "Amount", align: "right", cell: (r) => <span className="whitespace-nowrap tnum">{peso(r.amount)}</span> },
  {
    key: "refunded",
    header: "Refunded",
    align: "right",
    cell: (r) => <span className={r.refunded > 0 ? "whitespace-nowrap tnum" : "text-ink-3 tnum"}>{peso(r.refunded)}</span>,
  },
  { key: "net", header: "Kept", align: "right", cell: (r) => <span className="whitespace-nowrap font-bold tnum">{peso(r.net)}</span> },
];

function SalesReport({ query }: { query: Query }) {
  const report = useReport<SalesReportRow>("sales", query);
  const r = report.data ?? report.previous;
  if (report.error) return <ErrorBlock message={report.error.message} onRetry={report.reload} />;
  if (!r) return <LoadingBlock lines={8} />;
  const t = r.totals;
  return (
    <>
      <StatStrip
        className={report.loading ? "opacity-60" : undefined}
        items={[
          { label: "Payments", value: num(t.payments), sub: t.failed > 0 ? `${num(t.failed)} failed` : "None failed" },
          { label: "Collected", value: peso(t.collected), sub: "Paid, before refunds" },
          { label: "Refunded", value: peso(t.refunded) },
          { label: "Kept", value: peso(t.net), sub: "Collected less refunds" },
        ]}
      />
      <Panel title="Payments" description="Bookings, wallet top-ups and memberships, oldest first." flush>
        <DataTable caption="Sales report" rows={r.rows} columns={salesColumns} rowKey={(x) => `${x.gatewayRef}-${x.date}`} loading={report.loading} empty="No payments in this period." />
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------- routes

const routeColumns: Column<RouteReportRow>[] = [
  {
    key: "route",
    header: "Route",
    cell: (r) => (
      <span className="font-bold">
        <span className="code">{r.origin}</span> to <span className="code">{r.destination}</span>
      </span>
    ),
  },
  { key: "bookings", header: "Bookings", align: "right", cell: (r) => <span className="tnum">{num(r.bookings)}</span> },
  { key: "pax", header: "Passengers", align: "right", cell: (r) => <span className="tnum">{num(r.passengers)}</span> },
  { key: "load", header: "Seats filled", align: "right", cell: (r) => <span className="tnum">{r.avgLoadFactorPercent}%</span> },
  { key: "revenue", header: "Revenue", align: "right", cell: (r) => <span className="font-bold tnum">{peso(r.revenue)}</span> },
];

function RoutesReport({ query }: { query: Query }) {
  const report = useReport<RouteReportRow>("routes", query);
  const r = report.data ?? report.previous;
  if (report.error) return <ErrorBlock message={report.error.message} onRetry={report.reload} />;
  if (!r) return <LoadingBlock lines={8} />;
  const t = r.totals;
  const byRevenue = [...r.rows].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  return (
    <>
      <StatStrip
        className={report.loading ? "opacity-60" : undefined}
        items={[
          { label: "Routes flown", value: num(t.routes) },
          { label: "Bookings", value: num(t.bookings) },
          { label: "Passengers", value: num(t.passengers) },
          { label: "Revenue", value: peso(t.revenue), sub: "Paid, after refunds" },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Revenue by route" description={r.rows.length > 10 ? "The 10 highest-earning routes." : "Highest-earning first."}>
          <HorizontalBars
            emptyText="No flights in this period."
            rows={byRevenue.map((x) => ({
              key: x.route,
              label: (
                <>
                  <span className="code">{x.origin}</span> to <span className="code">{x.destination}</span>
                </>
              ),
              value: x.revenue,
              display: peso(x.revenue),
              detail: `${num(x.bookings)} ${x.bookings === 1 ? "booking" : "bookings"}, ${num(x.passengers)} passengers`,
            }))}
          />
        </Panel>
        <Panel title="All routes" description="Busiest first." flush>
          <DataTable caption="Route report" rows={r.rows} columns={routeColumns} rowKey={(x) => x.route} loading={report.loading} empty="No flights in this period." />
        </Panel>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- utilisation

const utilColumns: Column<UtilizationReportRow>[] = [
  {
    key: "aircraft",
    header: "Aircraft",
    cell: (r) => (
      <div className="whitespace-nowrap">
        <p>
          <Link href={`/admin/aircraft/${r.aircraftId}`} className="code font-bold text-blue hover:underline">
            {r.registrationNo}
          </Link>{" "}
          {r.aircraft}
        </p>
        <p className="text-[0.8125rem] text-ink-3">
          {categoryLabel[r.category]}, {r.operator}
        </p>
      </div>
    ),
  },
  { key: "flights", header: "Flights", align: "right", cell: (r) => <span className="tnum">{num(r.flights)}</span> },
  { key: "hours", header: "Flight hours", align: "right", cell: (r) => <span className="tnum">{r.flightHours}</span> },
  { key: "use", header: "Committed", align: "right", cell: (r) => <span className="tnum">{r.utilizationPercent}%</span> },
  { key: "load", header: "Seats filled", align: "right", cell: (r) => <span className="tnum">{r.flights > 0 ? `${r.avgLoadFactorPercent}%` : "None"}</span> },
  { key: "revenue", header: "Revenue", align: "right", cell: (r) => <span className="font-bold tnum">{peso(r.revenue)}</span> },
];

function UtilizationReport({ query }: { query: Query }) {
  const report = useReport<UtilizationReportRow>("utilization", query);
  const r = report.data ?? report.previous;
  if (report.error) return <ErrorBlock message={report.error.message} onRetry={report.reload} />;
  if (!r) return <LoadingBlock lines={8} />;
  const t = r.totals;
  const flown = r.rows.filter((x) => x.flightHours > 0).sort((a, b) => b.flightHours - a.flightHours);
  return (
    <>
      <StatStrip
        className={report.loading ? "opacity-60" : undefined}
        items={[
          { label: "Aircraft", value: num(t.aircraft) },
          { label: "Flights", value: num(t.flights), sub: "A round trip counts as two" },
          { label: "Flight hours", value: num(t.flightHours) },
          { label: "Revenue", value: peso(t.revenue), sub: "Paid, after refunds" },
        ]}
      />
      <Panel title="Flight hours by aircraft" description="Hours in the air on flights departing in the period. Aircraft that didn't fly are left out.">
        <HorizontalBars
          emptyText="No flights in this period."
          rows={flown.map((x) => ({
            key: x.aircraftId,
            label: <span className="code font-bold">{x.registrationNo}</span>,
            value: x.flightHours,
            display: `${x.flightHours} h`,
            detail: `${x.aircraft}: ${num(x.flights)} ${x.flights === 1 ? "flight" : "flights"}, booked ${x.utilizationPercent}% of the period`,
          }))}
        />
      </Panel>
      <Panel
        title="By aircraft"
        description="Committed is the share of the period the aircraft was booked, from preparation before departure to turnaround after landing."
        flush
      >
        <DataTable caption="Fleet use report" rows={r.rows} columns={utilColumns} rowKey={(x) => x.aircraftId} loading={report.loading} empty="No aircraft match." />
      </Panel>
    </>
  );
}
