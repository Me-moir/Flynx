"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AircraftVisual } from "@/components/aircraft-visual";
import { ChartMap, airportPoint } from "@/components/chart-map";
import { fareFromQuote, FareBreakdown } from "@/components/fare";
import { AirportSelect, shortCity, toSearchParams, TripTypeToggle, type SearchValues } from "@/components/flight-search";
import {
  Badge,
  Button,
  CheckboxField,
  Container,
  ErrorBlock,
  Facts,
  FormError,
  LoadingBlock,
  Notice,
  PageHeader,
  PageTitle,
  Panel,
  Stepper,
  TextField,
} from "@/components/ui";
import { aircraftPhoto } from "@/lib/aircraft-photos";
import { api, toApiError } from "@/lib/api";
import { dateTime, defaultDeparture, duration, fromPhInput, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { categoryLabel, crewRole } from "@/lib/labels";
import type { AircraftDetail, Airport, FareQuote } from "@/lib/types";

export default function AircraftPage() {
  const { id } = useParams<{ id: string }>();
  const aircraft = useApi<AircraftDetail>(`/api/aircraft/${id}`);
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  const a = aircraft.data;

  if (aircraft.error)
    return (
      <Container>
        <ErrorBlock message={aircraft.error.message} onRetry={aircraft.reload} />
      </Container>
    );
  if (!a)
    return (
      <Container>
        <LoadingBlock lines={10} />
      </Container>
    );

  const home = airports.data?.find((x) => x.id === a.homeAirport.id) ?? a.homeAirport;
  // The stock photo shows another aircraft of the same model, so say so (and credit it).
  const stock = a.imageUrl?.trim() ? undefined : aircraftPhoto(a.model);

  return (
    <Container>
      <PageTitle title={`${a.model} ${a.registrationNo}`} />
      <PageHeader
        back={{ href: "/fleet", label: "Fleet" }}
        title={a.model}
        description={
          <span>
            <span className="code text-ink">{a.registrationNo}</span>, {categoryLabel[a.category].toLowerCase()} flown by {a.operatorName}
          </span>
        }
        actions={a.isBookable ? <Badge tone="ok">Available to book</Badge> : <Badge tone="warn">Not bookable right now</Badge>}
      />

      <div className="glass overflow-hidden rounded-4xl p-2">
        <div className="relative aspect-2/1 overflow-hidden rounded-[26px] sm:aspect-[2.6/1]">
          <AircraftVisual aircraft={a} fit="slice" bank={-4} zoom={0.8} sizes="(min-width: 1240px) 1240px, 100vw" priority className="absolute inset-0 h-full w-full" />
          <span className="glass-on-art absolute left-4 top-4 rounded-full px-3 py-1 text-[0.8125rem] font-[560]">{categoryLabel[a.category]}</span>
          {stock && (
            <p className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/55 to-transparent px-4 pb-2.5 pt-8 text-right text-[0.6875rem] text-white/80">
              Shown: another aircraft of this type. Photo by{" "}
              <Link href="/credits" className="underline decoration-white/30 underline-offset-2 hover:text-white">
                {stock.author}, {stock.license}
              </Link>
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-4">
          {(
            [
              ["Seats", `${a.seatCapacity}`, "passengers"],
              ["Cruise", `${a.cruiseSpeedKts} kt`, `${Math.round(a.cruiseSpeedKts * 1.852).toLocaleString("en-PH")} km/h`],
              ["Range", `${a.rangeNm.toLocaleString("en-PH")} nm`, `${Math.round(a.rangeNm * 1.852).toLocaleString("en-PH")} km`],
              ["Per flight hour", peso(a.hourlyRate), "for the whole aircraft"],
            ] as const
          ).map(([k, v, sub]) => (
            <div key={k} className="px-5 pb-4 pt-5">
              <dt className="text-[0.8125rem] text-ink-3">{k}</dt>
              <dd className="mt-1 font-semiwide text-[1.35rem] font-[560] leading-tight">{v}</dd>
              <dd className="text-[0.78rem] text-ink-3">{sub}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-8">
          <div>
            {a.description && <p className="mb-6 max-w-prose text-[1.0625rem] leading-relaxed text-ink-2">{a.description}</p>}
            <Facts
              items={[
                ["Home base", `${a.homeAirport.code}, ${a.homeAirport.name}`],
                ["Year built", a.yearBuilt ?? "Not listed"],
                ["Flights with FLYNX", a.completedFlights],
              ]}
            />
          </div>

          {!a.isBookable && a.bookabilityIssues.length > 0 && (
            <Notice tone="warn" title="This aircraft can't be booked at the moment">
              <ul className="list-disc pl-4">
                {a.bookabilityIssues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </Notice>
          )}

          <div className="grid gap-8 md:grid-cols-2">
            <section className="glass rounded-3xl px-5 pb-4 pt-5">
              <h2 className="font-semiwide font-semibold">Crew</h2>
              {a.crew.length === 0 ? (
                <p className="mt-3 text-sm text-ink-3">No crew listed yet.</p>
              ) : (
                <ul className="mt-1 text-sm">
                  {a.crew.map((c) => (
                    <li key={`${c.name}-${c.role}`} className="flex justify-between gap-3 border-b border-rule py-2.5 last:border-0">
                      <span>{c.name}</span>
                      <span className="text-ink-3">{crewRole[c.role]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="glass rounded-3xl px-5 pb-4 pt-5">
              <h2 className="font-semiwide font-semibold">Already booked</h2>
              {a.blockedWindows.length === 0 ? (
                <p className="mt-3 text-sm text-ink-3">Nothing booked in the next 90 days.</p>
              ) : (
                <ul className="mt-1 text-sm">
                  {a.blockedWindows.slice(0, 8).map((w) => (
                    <li key={w.from} className="border-b border-rule py-2.5 last:border-0">
                      {dateTime(w.from)} to {dateTime(w.to)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[0.75rem] text-ink-3">Times include preparation before departure and turnaround after landing.</p>
            </section>
          </div>

          <figure className="glass overflow-hidden rounded-[28px]">
            <ChartMap
              airports={[airportPoint(home, { emphasis: true })]}
              fit={[[Number(home.longitude), Number(home.latitude)]]}
              minSpan={6}
              width={900}
              height={420}
              className="block h-auto w-full"
              label={`Home base of ${a.registrationNo}: ${home.name}`}
            />
            <figcaption className="border-t border-rule px-4 py-3 text-sm text-ink-2">
              Based at {home.name}. Trips can start from any airport; the aircraft positions there before your departure.
            </figcaption>
          </figure>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {airports.data && a.isBookable ? (
            <QuoteBox aircraft={a} airports={airports.data} />
          ) : !a.isBookable ? (
            <Panel title="Book this aircraft">
              <p className="text-sm text-ink-2">Bookings are paused for this aircraft. Browse the fleet for another one.</p>
            </Panel>
          ) : (
            <LoadingBlock />
          )}
        </aside>
      </div>
    </Container>
  );
}

function QuoteBox({ aircraft, airports }: { aircraft: AircraftDetail; airports: Airport[] }) {
  const router = useRouter();
  const heliportsAllowed = aircraft.category === "HELICOPTER";
  const choices = heliportsAllowed ? airports : airports.filter((x) => x.type === "AIRPORT");
  const [v, setV] = useState<SearchValues>({
    from: aircraft.homeAirport.id,
    to: "",
    trip: "ONE_WAY",
    depart: defaultDeparture(),
    ret: "",
    pax: "2",
    insured: false,
    cat: "",
  });
  const [quote, setQuote] = useState<FareQuote | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof SearchValues>(k: K, value: SearchValues[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setQuote(null);
  };

  const getQuote = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const q = await api.post<FareQuote>("/api/reservations/quote", {
        aircraftId: aircraft.id,
        originAirportId: v.from || null,
        destAirportId: v.to || null,
        tripType: v.trip,
        departAt: fromPhInput(v.depart) ?? null,
        returnAt: v.trip === "ROUND_TRIP" ? (fromPhInput(v.ret) ?? null) : null,
        paxCount: v.pax === "" ? null : Number(v.pax),
        insured: v.insured,
        pointsToRedeem: 0,
      });
      setQuote(q);
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors(apiErr.fieldErrors);
      setError(apiErr.hasFieldErrors ? "Please correct the highlighted fields." : apiErr.message);
    } finally {
      setBusy(false);
    }
  };

  const book = () => {
    const p = toSearchParams(v);
    p.set("aircraft", aircraft.id);
    router.push(`/book?${p.toString()}`);
  };

  return (
    <Panel title="Price a trip" description={`The fare is for the whole aircraft, up to ${aircraft.seatCapacity} passengers.`}>
      <form onSubmit={getQuote} noValidate className="space-y-4">
        <FormError message={error} />
        <AirportSelect label="From" value={v.from} onValue={(x) => set("from", x)} airports={choices} error={errors.originAirportId} />
        <AirportSelect label="To" value={v.to} onValue={(x) => set("to", x)} airports={choices} error={errors.destAirportId} placeholder="Destination" />
        <TripTypeToggle value={v.trip} onValue={(x) => set("trip", x)} />
        <TextField label="Departure (Philippine time)" type="datetime-local" value={v.depart} onValue={(x) => set("depart", x)} error={errors.departAt} />
        {v.trip === "ROUND_TRIP" && (
          <TextField label="Return (Philippine time)" type="datetime-local" value={v.ret} onValue={(x) => set("ret", x)} error={errors.returnAt} />
        )}
        <Stepper label="Passengers" min={1} max={aircraft.seatCapacity} value={v.pax} onValue={(x) => set("pax", x)} error={errors.paxCount} />
        <CheckboxField label="Add trip insurance" description="₱1,500 per passenger, per flight leg" checked={v.insured} onChange={(c) => set("insured", c)} />
        <Button icon="tag" type="submit" variant="secondary" loading={busy} className="w-full">
          Get the fare
        </Button>
      </form>

      {quote && (
        <div className="mt-6 border-t border-rule pt-4">
          {quote.available ? (
            <>
              <p className="mb-2 text-sm text-ink-2">
                {duration(quote.flightMinutes)} flight, {Math.round(quote.distanceKm).toLocaleString("en-PH")} km
                {quote.arrivalAt && `, landing ${dateTime(quote.arrivalAt)}`}.
              </p>
              <FareBreakdown fare={fareFromQuote(quote, Number(v.pax) || 1)} />
              <Button icon="plane" className="mt-5 w-full" size="lg" onClick={book}>
                Book this aircraft
              </Button>
              {quote.estimatedPointsEarned > 0 && (
                <p className="mt-2 text-center text-[0.8125rem] text-ink-3">
                  Earns about {quote.estimatedPointsEarned.toLocaleString("en-PH")} points after the flight.
                </p>
              )}
            </>
          ) : (
            <Notice tone="warn" title="Not available for this trip">
              {quote.unavailableReason}
            </Notice>
          )}
        </div>
      )}
      <p className="mt-4 text-[0.75rem] text-ink-3">
        {shortCity(aircraft.homeAirport.city)} is this aircraft&apos;s home base.{" "}
        {heliportsAllowed ? "Helicopters can use city heliports." : "Heliports are for helicopters only, so they aren't listed."}
      </p>
    </Panel>
  );
}
