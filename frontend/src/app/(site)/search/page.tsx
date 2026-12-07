"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AircraftRow } from "@/components/aircraft-row";
import { ChartMap, airportPoint } from "@/components/chart-map";
import { FlightSearchForm, readSearchParams, shortCity, toSearchParams, type SearchValues } from "@/components/flight-search";
import { ButtonLink, Container, EmptyState, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, cx } from "@/components/ui";
import { dateTime, duration, fromPhInput, km, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { AircraftSearchResponse, Airport } from "@/lib/types";

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <LoadingBlock lines={6} />
        </Container>
      }
    >
      <SearchView />
    </Suspense>
  );
}

const categories = [
  { value: "", label: "All aircraft" },
  { value: "JET", label: "Jets" },
  { value: "HELICOPTER", label: "Helicopters" },
  { value: "TURBOPROP", label: "Turboprops" },
];

function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const values = readSearchParams(params);
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });

  const ready = Boolean(values.from && values.to && values.depart);
  const results = useApi<AircraftSearchResponse>(ready ? "/api/aircraft/search" : null, {
    originAirportId: values.from,
    destAirportId: values.to,
    departAt: fromPhInput(values.depart),
    returnAt: values.trip === "ROUND_TRIP" ? fromPhInput(values.ret) : undefined,
    tripType: values.trip,
    paxCount: values.pax,
    category: values.cat || undefined,
    insured: values.insured,
  });

  const go = (v: SearchValues) => router.push(`/search?${toSearchParams(v).toString()}`);
  const origin = airports.data?.find((a) => a.id === values.from);
  const dest = airports.data?.find((a) => a.id === values.to);
  const fieldErrors = results.error?.fieldErrors ?? {};
  const generalError = results.error && !results.error.hasFieldErrors ? results.error.message : null;

  const bookHref = (aircraftId: string) => {
    const p = toSearchParams(values);
    p.set("aircraft", aircraftId);
    return `/book?${p.toString()}`;
  };

  return (
    <Container>
      <PageTitle title="Find an aircraft" />
      <PageHeader
        title={origin && dest ? `${shortCity(origin.city)} to ${shortCity(dest.city)}` : "Where are you flying?"}
        description={
          origin && dest
            ? `${values.trip === "ROUND_TRIP" ? "Round trip" : "One way"}, departing ${dateTime(fromPhInput(values.depart))} Philippine time, ${values.pax} ${values.pax === "1" ? "passenger" : "passengers"}.`
            : "Choose the airports, the time you want to leave and how many people are flying. We'll show every aircraft that can do the trip, with the full fare."
        }
      />

      <div className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5">
        {airports.data ? (
          <FlightSearchForm key={params.toString()} airports={airports.data} initial={values} errors={fieldErrors} onSearch={go} busy={results.loading} />
        ) : airports.error ? (
          <ErrorBlock message={airports.error.message} onRetry={airports.reload} />
        ) : (
          <LoadingBlock lines={4} />
        )}
      </div>

      {ready && (
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-labelledby="results-heading" aria-busy={results.loading}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
              <h2 id="results-heading" className="font-bold">
                {results.data ? `${results.data.results.length} aircraft available` : "Available aircraft"}
              </h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
                {categories.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => go({ ...values, cat: c.value })}
                    aria-pressed={values.cat === c.value}
                    className={cx(
                      "rounded-full border px-3 py-1 text-[0.8125rem] font-bold transition-colors",
                      values.cat === c.value ? "border-ink bg-ink text-white" : "border-rule-strong bg-surface text-ink-2 hover:border-ink-3",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {generalError && (
              <div className="mt-6">
                <ErrorBlock message={generalError} onRetry={results.reload} />
              </div>
            )}
            {results.error?.hasFieldErrors && (
              <Notice tone="warn" className="mt-6" title="Check the search details">
                Fix the highlighted fields above, then search again.
              </Notice>
            )}
            {results.loading && <LoadingBlock lines={8} className="mt-6" />}

            {results.data && results.data.results.length === 0 && (
              <div className="mt-6">
                <EmptyState title="No aircraft can make this trip">
                  {results.data.notes.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </EmptyState>
              </div>
            )}

            {results.data?.results.map(({ aircraft, quote }) => (
              <AircraftRow
                key={aircraft.id}
                aircraft={aircraft}
                href={`/fleet/${aircraft.id}`}
                aside={
                  quote && (
                    <>
                      <p className="text-[0.8125rem] text-ink-3">
                        {duration(quote.flightMinutes)} flight{quote.legs > 1 ? ", each way" : ""}
                      </p>
                      <p className="font-semiwide text-[1.6rem] font-bold leading-none tnum">{peso(quote.total)}</p>
                      <p className="text-[0.75rem] text-ink-3">
                        {quote.discountAmount > 0 ? `Includes ${quote.discountPercent}% ${quote.tierName} discount` : "Total for the whole aircraft"}
                        {quote.insuranceFee > 0 ? ", with insurance" : ""}
                      </p>
                      <ButtonLink href={bookHref(aircraft.id)} className="mt-1">
                        Choose
                      </ButtonLink>
                    </>
                  )
                }
              />
            ))}
          </section>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            {origin && dest && (
              <figure className="overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface">
                <ChartMap
                  airports={[airportPoint(origin, { emphasis: true }), airportPoint(dest, { emphasis: true })]}
                  routes={[{ id: "route", from: [origin.longitude, origin.latitude], to: [dest.longitude, dest.latitude] }]}
                  width={760}
                  height={560}
                  className="block h-auto w-full"
                  label={`Route from ${origin.city} to ${dest.city}`}
                />
                <figcaption className="flex justify-between gap-3 border-t border-rule px-4 py-3 text-sm">
                  <span>
                    <span className="code">{origin.code}</span> to <span className="code">{dest.code}</span>
                  </span>
                  <span className="tnum text-ink-2">{km(results.data?.routeDistanceKm)} great-circle distance</span>
                </figcaption>
              </figure>
            )}
            {results.data && results.data.results.length > 0 && results.data.notes.length > 0 && (
              <Notice tone="info" title="Why some aircraft aren't listed">
                <ul className="space-y-1">
                  {results.data.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </Notice>
            )}
            <p className="text-[0.8125rem] text-ink-3">
              Fares are for the whole aircraft, not per seat. Times are flight estimates; your operator confirms the schedule. See{" "}
              <Link href="/fleet" className="font-bold text-blue hover:underline">
                the full fleet
              </Link>{" "}
              for specifications.
            </p>
          </aside>
        </div>
      )}
    </Container>
  );
}
