"use client";

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { AircraftVisual } from "@/components/aircraft-visual";
import { fareFromQuote, FareBreakdown } from "@/components/fare";
import { AirportSelect, readSearchParams, TripTypeToggle, type SearchValues } from "@/components/flight-search";
import { RouteCodes } from "@/components/route";
import { useToast } from "@/components/toast";
import {
  Button,
  CheckboxField,
  Container,
  ErrorBlock,
  FormError,
  LoadingBlock,
  Notice,
  PageHeader,
  PageTitle,
  Panel,
  TextAreaField,
  TextField,
} from "@/components/ui";
import { api, toApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateTime, duration, fromPhInput, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { AircraftDetail, Airport, FareQuote, Reservation, RewardSummary } from "@/lib/types";

interface PassengerInput {
  fullName: string;
  birthDate: string;
  nationality: string;
  idDocumentNo: string;
}
const blankPassenger = (): PassengerInput => ({ fullName: "", birthDate: "", nationality: "Filipino", idDocumentNo: "" });

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <LoadingBlock lines={8} />
        </Container>
      }
    >
      <Book />
    </Suspense>
  );
}

function Book() {
  const params = useSearchParams();
  const aircraftId = params.get("aircraft");
  const aircraft = useApi<AircraftDetail>(aircraftId ? `/api/aircraft/${aircraftId}` : null);
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  const rewards = useApi<RewardSummary>("/api/rewards/mine");

  if (!aircraftId)
    return (
      <Container narrow>
        <Notice tone="info" title="Choose an aircraft first">
          Search for a route to see which aircraft are free, then pick one to book.{" "}
          <Link href="/search" className="font-semibold text-blue hover:underline">
            Find an aircraft
          </Link>
        </Notice>
      </Container>
    );
  if (aircraft.error)
    return (
      <Container>
        <ErrorBlock message={aircraft.error.message} onRetry={aircraft.reload} />
      </Container>
    );
  if (!aircraft.data || !airports.data)
    return (
      <Container>
        <LoadingBlock lines={10} />
      </Container>
    );

  return (
    <BookingForm
      aircraft={aircraft.data}
      airports={airports.data}
      initial={readSearchParams(params)}
      pointsBalance={rewards.data?.balance ?? 0}
      minRedeem={rewards.data?.rule?.minRedeemPoints ?? 0}
    />
  );
}

function BookingForm({
  aircraft,
  airports,
  initial,
  pointsBalance,
  minRedeem,
}: {
  aircraft: AircraftDetail;
  airports: Airport[];
  initial: SearchValues;
  pointsBalance: number;
  minRedeem: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const { profile } = useAuth();
  const [trip, setTrip] = useState<SearchValues>(initial);
  const [points, setPoints] = useState(0);
  const [passengers, setPassengers] = useState<PassengerInput[]>(() => {
    const count = Math.max(1, Math.min(aircraft.seatCapacity, Number(initial.pax) || 1));
    const list = Array.from({ length: count }, blankPassenger);
    if (profile) list[0] = { ...list[0], fullName: profile.fullName, birthDate: profile.birthday ?? "" };
    return list;
  });
  const [specialRequests, setSpecialRequests] = useState("");
  const [quote, setQuote] = useState<FareQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const choices = aircraft.category === "HELICOPTER" ? airports : airports.filter((a) => a.type === "AIRPORT");
  const origin = airports.find((a) => a.id === trip.from);
  const dest = airports.find((a) => a.id === trip.to);
  const paxCount = passengers.length;

  const tripBody = {
    aircraftId: aircraft.id,
    originAirportId: trip.from || null,
    destAirportId: trip.to || null,
    tripType: trip.trip,
    departAt: fromPhInput(trip.depart) ?? null,
    returnAt: trip.trip === "ROUND_TRIP" ? (fromPhInput(trip.ret) ?? null) : null,
    paxCount,
    insured: trip.insured,
    pointsToRedeem: points,
  };
  const quoteKey = JSON.stringify(tripBody);

  // Re-price whenever the trip changes (after a short pause).
  useEffect(() => {
    const body = JSON.parse(quoteKey) as typeof tripBody;
    if (!body.originAirportId || !body.destAirportId || !body.departAt) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setQuoting(true);
      try {
        const q = await api.post<FareQuote>("/api/reservations/quote", body);
        if (!active) return;
        setQuote(q);
        setPoints((p) => (p > q.maxRedeemablePoints ? q.maxRedeemablePoints : p));
        setQuoteError(null);
        setErrors((e) => {
          const next = { ...e };
          for (const k of ["originAirportId", "destAirportId", "departAt", "returnAt", "paxCount", "pointsToRedeem"]) delete next[k];
          return next;
        });
      } catch (err) {
        if (!active) return;
        const apiErr = toApiError(err);
        setQuote(null);
        setErrors((e) => ({ ...e, ...apiErr.fieldErrors }));
        setQuoteError(apiErr.hasFieldErrors ? Object.values(apiErr.fieldErrors)[0] : apiErr.message);
      } finally {
        if (active) setQuoting(false);
      }
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [quoteKey]);

  const setTripField = <K extends keyof SearchValues>(k: K, v: SearchValues[K]) => setTrip((t) => ({ ...t, [k]: v }));
  const setPassenger = (i: number, field: keyof PassengerInput, value: string) =>
    setPassengers((list) => list.map((p, idx) => (idx === i ? { ...p, [field]: value } : p)));

  const maxPoints = quote?.maxRedeemablePoints ?? 0;
  const canUsePoints = maxPoints > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError(null);
    try {
      const reservation = await api.post<Reservation>("/api/reservations", {
        ...tripBody,
        specialRequests: specialRequests.trim() || null,
        passengers: passengers.map((p) => ({
          fullName: p.fullName.trim() || null,
          birthDate: p.birthDate || null,
          nationality: p.nationality.trim() || null,
          idDocumentNo: p.idDocumentNo.trim() || null,
        })),
      });
      if (reservation.status === "CONFIRMED") {
        toast.show(`Booked. ${reservation.bookingRef} is confirmed.`);
        router.push(`/trips/${reservation.id}/ticket`);
      } else {
        toast.show(`Aircraft held for 30 minutes. Booking ${reservation.bookingRef} is waiting for payment.`);
        router.push(`/trips/${reservation.id}/pay`);
      }
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors(apiErr.fieldErrors);
      setFormError(apiErr.hasFieldErrors ? "Please correct the highlighted fields." : apiErr.message);
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <Container>
      <PageTitle title={`Book ${aircraft.model}`} />
      <PageHeader
        back={{ href: `/fleet/${aircraft.id}`, label: aircraft.model }}
        title="Book your flight"
        description="Check the trip, add everyone who is flying, then reserve. The aircraft is held for 30 minutes while you pay."
      />

      <form onSubmit={submit} noValidate className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-8">
          <FormError message={formError} />

          <Panel title="Trip">
            <div className="grid gap-4 sm:grid-cols-2">
              <AirportSelect label="From" value={trip.from} onValue={(v) => setTripField("from", v)} airports={choices} error={errors.originAirportId} />
              <AirportSelect label="To" value={trip.to} onValue={(v) => setTripField("to", v)} airports={choices} error={errors.destAirportId} placeholder="Destination" />
              <TripTypeToggle value={trip.trip} onValue={(v) => setTripField("trip", v)} />
              <TextField label="Departure (Philippine time)" type="datetime-local" value={trip.depart} onValue={(v) => setTripField("depart", v)} error={errors.departAt} />
              {trip.trip === "ROUND_TRIP" && (
                <TextField
                  className="sm:col-start-2"
                  label="Return (Philippine time)"
                  type="datetime-local"
                  value={trip.ret}
                  onValue={(v) => setTripField("ret", v)}
                  error={errors.returnAt}
                  hint="At least an hour after you land, and within 30 days."
                />
              )}
              <div className="sm:col-span-2">
                <CheckboxField
                  label="Add trip insurance"
                  description="₱1,500 per passenger for each flight leg. Covers medical costs and baggage on the flight."
                  checked={trip.insured}
                  onChange={(c) => setTripField("insured", c)}
                />
              </div>
            </div>
          </Panel>

          <Panel
            title={`Passengers (${paxCount} of ${aircraft.seatCapacity} seats)`}
            description="Enter names as they appear on each passenger's ID. The first passenger is the lead contact."
            actions={
              <Button
                variant="secondary"
                size="sm"
                disabled={paxCount >= aircraft.seatCapacity}
                onClick={() => setPassengers((list) => [...list, blankPassenger()])}
              >
                <Plus className="size-4" aria-hidden /> Add passenger
              </Button>
            }
          >
            {errors.passengers && <p className="mb-3 text-[0.8125rem] text-danger">{errors.passengers}</p>}
            {errors.paxCount && <p className="mb-3 text-[0.8125rem] text-danger">{errors.paxCount}</p>}
            <ol className="space-y-6">
              {passengers.map((p, i) => (
                <li key={i} className="grid gap-4 border-b border-rule pb-6 last:border-0 last:pb-0 sm:grid-cols-[2.25rem_1fr]">
                  <span aria-hidden className="grid size-8 place-items-center rounded-full bg-ink/[0.07] font-semiwide text-[0.875rem] font-semibold text-ink-2 sm:mt-6">
                    {i + 1}
                  </span>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      className="sm:col-span-2"
                      label={i === 0 ? "Full name (lead passenger)" : "Full name"}
                      value={p.fullName}
                      onValue={(v) => setPassenger(i, "fullName", v)}
                      error={errors[`passengers[${i}].fullName`]}
                    />
                    <TextField
                      label="Date of birth"
                      optional
                      type="date"
                      value={p.birthDate}
                      onValue={(v) => setPassenger(i, "birthDate", v)}
                      error={errors[`passengers[${i}].birthDate`]}
                    />
                    <TextField
                      label="Nationality"
                      optional
                      value={p.nationality}
                      onValue={(v) => setPassenger(i, "nationality", v)}
                      error={errors[`passengers[${i}].nationality`]}
                    />
                    <TextField
                      className="sm:col-span-2"
                      label="Passport or government ID number"
                      optional
                      value={p.idDocumentNo}
                      onValue={(v) => setPassenger(i, "idDocumentNo", v)}
                      error={errors[`passengers[${i}].idDocumentNo`]}
                      hint={dest?.country && origin?.country && dest.country !== origin.country ? "Needed for international flights." : undefined}
                    />
                    {passengers.length > 1 && (
                      <div className="sm:col-span-2">
                        <Button variant="ghost" size="sm" onClick={() => setPassengers((list) => list.filter((_, idx) => idx !== i))}>
                          <Trash2 className="size-4" aria-hidden /> Remove passenger {i + 1}
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Anything the crew should know?">
            <TextAreaField
              label="Special requests"
              optional
              rows={3}
              maxLength={500}
              value={specialRequests}
              onValue={setSpecialRequests}
              error={errors.specialRequests}
              hint="Catering, extra baggage, pets, a wheelchair, a celebration. Up to 500 characters."
            />
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="glass overflow-hidden rounded-[28px]">
            <div className="p-2">
              <div className="relative aspect-[2.3/1] overflow-hidden rounded-[20px]">
                <AircraftVisual aircraft={aircraft} fit="slice" bank={-4} zoom={0.86} className="absolute inset-0 h-full w-full" />
              </div>
            </div>
            <div className="border-b border-rule px-5 pb-4 pt-2">
              <p className="font-semiwide font-semibold">{aircraft.model}</p>
              <p className="text-[0.8125rem] text-ink-2">
                <span className="code text-ink">{aircraft.registrationNo}</span>, {aircraft.operatorName}
              </p>
            </div>
            <div className="space-y-5 px-5 py-5">
              {origin && dest ? (
                <RouteCodes origin={origin} destination={dest} departAt={quote?.departAt ?? undefined} arrivalAt={quote?.arrivalAt ?? undefined} roundTrip={trip.trip === "ROUND_TRIP"} />
              ) : (
                <p className="text-sm text-ink-3">Choose where you&apos;re flying from and to.</p>
              )}
              {quote && (
                <p className="text-[0.8125rem] text-ink-2">
                  {dateTime(quote.departAt)}, {duration(quote.flightMinutes)} flight
                  {quote.returnAt && `. Return ${dateTime(quote.returnAt)}`}.
                </p>
              )}

              {quoteError && !quote && <Notice tone="warn">{quoteError}</Notice>}
              {quote && !quote.available && (
                <Notice tone="warn" title="Not available">
                  {quote.unavailableReason}
                </Notice>
              )}
              {quote && <FareBreakdown fare={fareFromQuote(quote, paxCount)} className={quoting ? "opacity-60" : undefined} />}
              {!quote && quoting && <LoadingBlock lines={4} />}

              {quote && canUsePoints && (
                <div className="rounded-[18px] border border-rule bg-ink/3 px-4 py-3">
                  <label htmlFor="points" className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                    Use points
                    <span className="font-normal text-ink-3">
                      {pointsBalance.toLocaleString("en-PH")} available
                    </span>
                  </label>
                  <input
                    id="points"
                    type="range"
                    min={0}
                    max={maxPoints}
                    step={Math.max(1, Math.round(maxPoints / 100))}
                    value={Math.min(points, maxPoints)}
                    onChange={(e) => {
                      // Points can't be used below the minimum, so snap small values to it.
                      const value = Number(e.target.value);
                      setPoints(value === 0 ? 0 : Math.min(maxPoints, Math.max(value, minRedeem)));
                    }}
                    className="mt-3 w-full accent-accent"
                    aria-describedby="points-help"
                  />
                  <p id="points-help" className="mt-1 text-[0.8125rem] text-ink-2">
                    {points > 0 ? `${points.toLocaleString("en-PH")} points take ${peso(points * quote.pesoValuePerPoint)} off.` : `Up to ${maxPoints.toLocaleString("en-PH")} points can be used on this fare.`}
                  </p>
                  {errors.pointsToRedeem && <p className="mt-1 text-[0.8125rem] text-danger">{errors.pointsToRedeem}</p>}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={!quote || !quote.available}>
                {quote && quote.total === 0 ? "Confirm booking" : "Reserve and continue to payment"}
              </Button>
              <p className="text-[0.75rem] text-ink-3">
                Nothing is charged yet. Cancel 48 hours or more before departure for a full refund, 24 to 48 hours for half.
              </p>
            </div>
          </div>
        </aside>
      </form>
    </Container>
  );
}
