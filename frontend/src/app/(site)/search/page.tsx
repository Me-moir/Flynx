"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AircraftRow } from "@/components/aircraft-row";
import { ChartMap, airportPoint } from "@/components/chart-map";
import { FlightSearchForm, readSearchParams, shortCity, toSearchParams, type SearchValues } from "@/components/flight-search";
import { Modal } from "@/components/modal";
import { Button, ButtonLink, Container, Facts, EmptyState, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, Segmented, Skeleton } from "@/components/ui";
import { dateTime, duration, fromPhInput, km, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { categoryLabel } from "@/lib/labels";
import type { AircraftSearchResponse, AircraftSearchResult, Airport } from "@/lib/types";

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
  const [details, setDetails] = useState<AircraftSearchResult | null>(null);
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
            : "Choose the airports, the time you want to leave and how many people are flying. We'll show every aircraft free to fly it, each with the full price for the whole aircraft."
        }
      />

      <div className="glass-raised rounded-sheet p-5 sm:p-6">
        {airports.data ? (
          <FlightSearchForm key={params.toString()} airports={airports.data} initial={values} errors={fieldErrors} onSearch={go} busy={results.loading} />
        ) : airports.error ? (
          <ErrorBlock message={airports.error.message} onRetry={airports.reload} />
        ) : (
          <LoadingBlock lines={4} />
        )}
      </div>

      {ready && (
        <div className="mt-10">
          <section aria-labelledby="results-heading" aria-busy={results.loading}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="results-heading" className="font-semiwide text-[1.15rem] font-semibold">
                {results.data ? `${results.data.results.length} aircraft available` : "Available aircraft"}
              </h2>
              <Segmented label="Filter by type" value={values.cat} onChange={(v) => go({ ...values, cat: v })} options={categories} size="sm" />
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
            {results.loading && (
              <div className="mt-6 space-y-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-44 rounded-[26px]" />
                ))}
              </div>
            )}

            {results.data && results.data.results.length === 0 && (
              <div className="mt-6">
                <EmptyState title="No aircraft can make this trip">
                  {results.data.notes.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </EmptyState>
              </div>
            )}

            <div className="mt-6 space-y-4">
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
                      <p className="font-semiwide text-[1.6rem] font-[560] leading-none">{peso(quote.total)}</p>
                      <p className="text-[0.75rem] text-ink-3">
                        {quote.discountAmount > 0 ? `Includes ${quote.discountPercent}% ${quote.tierName} discount` : "Total for the whole aircraft"}
                        {quote.insuranceFee > 0 ? ", with insurance" : ""}
                      </p>
                      <div className="mt-1 flex gap-2">
                        <Button variant="secondary" icon="eye" onClick={() => setDetails({ aircraft, quote })}>
                          Details
                        </Button>
                        <ButtonLink icon="arrow-right" href={bookHref(aircraft.id)}>
                          Choose
                        </ButtonLink>
                      </div>
                    </>
                  )
                }
              />
            ))}
            </div>

            {results.data && results.data.results.length > 0 && (
              <div className="mt-8 space-y-4">
                {results.data.notes.length > 0 && (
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
                  <Link href="/fleet" className="font-semibold text-blue hover:underline">
                    the full fleet
                  </Link>{" "}
                  for specifications.
                </p>
              </div>
            )}
          </section>

          {details && origin && dest && (
            <TripDetails
              result={details}
              origin={origin}
              dest={dest}
              routeKm={results.data?.routeDistanceKm}
              bookHref={bookHref(details.aircraft.id)}
              onClose={() => setDetails(null)}
            />
          )}

        </div>
      )}
    </Container>
  );
}

/** The extended view of one search result: the route on the map, the aircraft and how the fare adds up. */
function TripDetails({
  result: { aircraft: a, quote: q },
  origin,
  dest,
  routeKm,
  bookHref,
  onClose,
}: {
  result: AircraftSearchResult;
  origin: Airport;
  dest: Airport;
  routeKm?: number | null;
  bookHref: string;
  onClose: () => void;
}) {
  const base = a.homeAirport;
  const fromBase = base.id !== origin.id;
  const points = [airportPoint(origin, { emphasis: true }), airportPoint(dest, { emphasis: true })];
  if (fromBase && base.id !== dest.id) points.push(airportPoint(base));
  const routes = [{ id: "route", from: [origin.longitude, origin.latitude] as [number, number], to: [dest.longitude, dest.latitude] as [number, number] }];
  const positioning = fromBase ? [{ id: "base", from: [base.longitude, base.latitude] as [number, number], to: [origin.longitude, origin.latitude] as [number, number], style: "faint" as const }] : [];

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={a.model}
      description={
        <>
          <span className="code text-ink">{a.registrationNo}</span>, {categoryLabel[a.category].toLowerCase()} flown by {a.operatorName}
        </>
      }
      footer={
        <>
          <ButtonLink variant="secondary" href={`/fleet/${a.id}`}>
            View aircraft page
          </ButtonLink>
          <ButtonLink icon="arrow-right" href={bookHref}>
            Choose this aircraft
          </ButtonLink>
        </>
      }
    >
      <div className="space-y-6">
        <figure className="overflow-hidden rounded-[20px] border border-rule">
          <ChartMap
            airports={points}
            routes={[...positioning, ...routes]}
            width={760}
            height={340}
            className="block h-auto w-full"
            label={`Route from ${origin.city} to ${dest.city}`}
          />
          <figcaption className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-rule px-4 py-3 text-sm">
            <span>
              <span className="code">{origin.code}</span> {shortCity(origin.city)} to <span className="code">{dest.code}</span> {shortCity(dest.city)}
            </span>
            <span className="text-ink-2">{km(routeKm ?? q?.distanceKm)} great-circle distance</span>
          </figcaption>
        </figure>

        <div className="grid gap-6 sm:grid-cols-2">
          <section>
            <h3 className="mb-3 text-[0.8125rem] font-semibold text-ink-3">The trip</h3>
            <Facts
              items={[
                ...(q
                  ? ([
                      ["Flight time", `${duration(q.flightMinutes)}${q.legs > 1 ? " each way" : ""}`],
                      ...(q.departAt ? ([["Departs", dateTime(q.departAt)]] as [string, string][]) : []),
                      ...(q.arrivalAt ? ([["Arrives", dateTime(q.arrivalAt)]] as [string, string][]) : []),
                      ...(q.returnAt ? ([["Returns", dateTime(q.returnAt)]] as [string, string][]) : []),
                    ] as [string, string][])
                  : []),
                ["Positioning", fromBase ? `Flies in from ${base.code} ${shortCity(base.city)}` : `Already based at ${base.code}`],
              ]}
            />
          </section>
          <section>
            <h3 className="mb-3 text-[0.8125rem] font-semibold text-ink-3">The aircraft</h3>
            <Facts
              items={[
                ["Seats", a.seatCapacity],
                ["Cruise speed", `${a.cruiseSpeedKts} kt`],
                ["Range", `${a.rangeNm.toLocaleString("en-PH")} nm`],
                ["Home base", `${base.code} ${shortCity(base.city)}`],
                ...(a.yearBuilt ? ([["Built", a.yearBuilt]] as [string, number][]) : []),
              ]}
            />
          </section>
        </div>

        {q && (
          <section>
            <h3 className="mb-3 text-[0.8125rem] font-semibold text-ink-3">How the fare adds up</h3>
            <dl className="space-y-2 text-sm">
              <FareLine label={`${q.billableHoursPerLeg} h${q.legs > 1 ? ` × ${q.legs} legs` : ""} at ${peso(q.hourlyRate)} per hour`} value={peso(q.baseFare)} />
              {q.insuranceFee > 0 && <FareLine label="Passenger insurance" value={peso(q.insuranceFee)} />}
              {q.discountAmount > 0 && <FareLine label={`${q.tierName ?? "Member"} discount, ${q.discountPercent}%`} value={`−${peso(q.discountAmount)}`} />}
              <div className="flex items-baseline justify-between gap-4 border-t border-rule pt-3">
                <dt className="font-semibold">Total for the whole aircraft</dt>
                <dd className="font-semiwide text-[1.25rem] font-[620]">{peso(q.total)}</dd>
              </div>
            </dl>
            {q.estimatedPointsEarned > 0 && <p className="mt-3 text-[0.8125rem] text-ink-3">{`You'd earn about ${q.estimatedPointsEarned.toLocaleString("en-PH")} reward points on this trip.`}</p>}
          </section>
        )}

        {a.description && <p className="text-sm text-ink-2">{a.description}</p>}
      </div>
    </Modal>
  );
}

function FareLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-2">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
