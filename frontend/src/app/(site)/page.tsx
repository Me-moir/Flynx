"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AircraftCard } from "@/components/aircraft-row";
import { AircraftArt, type ArtKind } from "@/components/art/aircraft-art";
import { ChartMap, airportPoint, type MapRoute } from "@/components/chart-map";
import { DestinationPhoto } from "@/components/destination-photo";
import { FlightSearchForm, readSearchParams, shortCity, toSearchParams } from "@/components/flight-search";
import { ButtonLink, LoadingBlock, Skeleton, buttonClass, cx } from "@/components/ui";
import { useApi } from "@/lib/hooks";
import { HERO_PHOTO } from "@/lib/place-photos";
import type { Aircraft, Airport, PublicStats, RewardRule, SubscriptionTier } from "@/lib/types";

// Sample routes drawn on the chart: everyday charters out of Manila, plus the two international ones.
const HERO_ROUTES = ["MPH", "ENI", "USU", "IAO", "TAG", "CEB", "DVO", "LAO", "HKG", "SIN"];
const FLY_ALONG = "IAO";
const PH_FRAME: [number, number][] = [
  [117.2, 5.2],
  [126.6, 20.4],
];
// Island airstrips shown as the view from a cabin window.
const WINDOWS = ["ENI", "USU", "MPH", "IAO", "TAG", "BAG"];

const KINDS: { cat: "JET" | "HELICOPTER" | "TURBOPROP"; art: ArtKind; title: string; body: string; plural: string }[] = [
  {
    cat: "JET",
    art: "jet-mid",
    title: "Jets for distance",
    body: "Cross the country in about an hour, or fly nonstop to Hong Kong and Singapore in a quiet cabin with room to work.",
    plural: "jets",
  },
  {
    cat: "HELICOPTER",
    art: "heli-light",
    title: "Helicopters for the city",
    body: "Lift off from Makati or BGC and skip the traffic to Tagaytay, Clark or the coast. City heliports take helicopters only.",
    plural: "helicopters",
  },
  {
    cat: "TURBOPROP",
    art: "turboprop-single",
    title: "Turboprops for island strips",
    body: "Short runways like El Nido, Coron and Siargao suit these efficient aircraft, with more seats for the price.",
    plural: "turboprops",
  },
];

export default function HomePage() {
  const router = useRouter();
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  const stats = useApi<PublicStats>("/api/reports/public-stats", undefined, { auth: false });
  const featured = useApi<Aircraft[]>("/api/aircraft/featured", undefined, { auth: false });
  const tiers = useApi<SubscriptionTier[]>("/api/subscription-tiers", undefined, { auth: false });
  const rule = useApi<RewardRule | undefined>("/api/reward-rules/active", undefined, { auth: false });

  const list = airports.data ?? [];
  const mnl = list.find((a) => a.code === "MNL");
  const routes: MapRoute[] = mnl
    ? HERO_ROUTES.flatMap((code) => {
        const to = list.find((a) => a.code === code);
        if (!to) return [];
        const international = to.country !== mnl.country;
        return [{ id: code, from: [mnl.longitude, mnl.latitude], to: [to.longitude, to.latitude], style: international ? "faint" : "booked" } satisfies MapRoute];
      })
    : [];
  // The two Metro Manila helipads sit on top of MNL at this scale, so the overview chart leaves them out.
  const chartAirports = list.filter((a) => !(a.type === "HELIPORT" && a.city.includes("Metro Manila")));
  const points = chartAirports.map((a) =>
    airportPoint(a, { emphasis: a.code === "MNL", label: a.type === "AIRPORT", dim: a.type === "AIRPORT" && !HERO_ROUTES.includes(a.code) && a.code !== "MNL" }),
  );
  const windows = WINDOWS.flatMap((code) => list.filter((a) => a.code === code));

  const s = stats.data;
  const paidTiers = (tiers.data ?? []).filter((t) => t.monthlyFee > 0);
  const maxDiscount = paidTiers.length ? Math.max(...paidTiers.map((t) => t.discountPercent)) : 0;
  const minDiscount = paidTiers.length ? Math.min(...paidTiers.map((t) => t.discountPercent)) : 0;
  const delay = (ms: number) => ({ animationDelay: `${ms}ms` });

  return (
    <>
      {/* ------------------------------------------------------------ hero: sunset over Bacuit Bay, El Nido */}
      <section className="relative -mt-19 overflow-hidden bg-[#0a1329] text-white" aria-labelledby="hero-title">
        <Image src={HERO_PHOTO.src} alt="" fill priority placeholder="blur" sizes="100vw" className="object-cover object-[55%_50%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(100deg,rgb(6_13_36/0.72)_0%,rgb(6_13_36/0.35)_45%,transparent_70%)]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-[#0a1329]/80 to-transparent" />

        <div className="relative mx-auto flex min-h-[max(44rem,100svh)] max-w-310 flex-col justify-end px-5 pb-10 pt-32 sm:px-8 lg:pb-16">
          <h1 id="hero-title" className="display-xl rise-in max-w-[11ch]">
            Private flights, island to island.
          </h1>
          <p className="rise-in mt-6 max-w-136 text-[1.0625rem] leading-relaxed text-white/80" style={delay(120)}>
            Charter a whole jet, turboprop or helicopter between {s ? `${s.airports} airports and ${s.heliports} city heliports` : "airports and city heliports"} across the
            Philippines. You see the full fare before you book, the aircraft is held for you while you pay, and you can follow the flight live.
          </p>

          <div data-theme="night" className="glass-on-art rise-in mt-9 max-w-248 rounded-sheet p-5 sm:p-6" style={delay(240)}>
            {airports.data ? (
              <FlightSearchForm
                airports={airports.data}
                initial={readSearchParams(new URLSearchParams())}
                onSearch={(v) => router.push(`/search?${toSearchParams(v).toString()}`)}
              />
            ) : airports.error ? (
              <p className="text-sm text-danger">{airports.error.message}</p>
            ) : (
              <LoadingBlock lines={4} />
            )}
          </div>
        </div>
        <p className="absolute bottom-3 right-5 text-[0.6875rem] text-white/60 sm:right-8">
          {HERO_PHOTO.place}. Photo by{" "}
          <Link href="/credits" className="underline decoration-white/30 underline-offset-2 hover:text-white">
            {HERO_PHOTO.author}, {HERO_PHOTO.license}
          </Link>
        </p>
      </section>

      {/* ------------------------------------------------------------ by kind of trip */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="kinds-title">
        <h2 id="kinds-title" className="display-l max-w-[18ch]">
          Choose the aircraft for the trip
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {KINDS.map((k) => {
            const count = s?.[k.plural as "jets" | "helicopters" | "turboprops"];
            return (
              <article key={k.cat} className="glass flex flex-col overflow-hidden rounded-[28px] p-2">
                <AircraftArt kind={k.art} className="block aspect-2/1 w-full rounded-panel" />
                <div className="flex flex-1 flex-col px-4 pb-4 pt-5">
                  <h3 className="font-semiwide text-[1.2rem] font-semibold">{k.title}</h3>
                  <p className="mt-2 text-ink-2">{k.body}</p>
                  <Link href={`/fleet?cat=${k.cat}`} className="mt-5 inline-flex items-center gap-1 self-start font-semibold text-blue hover:underline">
                    {count !== undefined ? `See ${count} ${count === 1 ? k.plural.slice(0, -1) : k.plural}` : `See ${k.plural}`}
                    <ArrowUpRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------ the window seat */}
      {(windows.length > 0 || airports.loading) && (
        <section className="pt-24" aria-labelledby="windows-title">
          <div className="mx-auto max-w-310 px-5 sm:px-8">
            <h2 id="windows-title" className="display-l max-w-[20ch]">
              Land right at the island
            </h2>
            <p className="mt-4 max-w-xl text-ink-2">
              Every charter flies direct, so there is no connection on the way. Choose a destination to see which aircraft can take you there.
            </p>
          </div>
          <ul className="scrollbar-none mx-auto mt-10 flex max-w-310 snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:scroll-px-8 sm:px-8 lg:grid lg:grid-cols-6 lg:gap-5 lg:overflow-visible">
            {windows.length === 0
              ? WINDOWS.map((c) => (
                  <li key={c} className="w-40 shrink-0 lg:w-auto">
                    <Skeleton className="aspect-3/4 rounded-[44%/33%]" />
                  </li>
                ))
              : windows.map((a) => (
                  <li key={a.id} className="w-40 shrink-0 snap-start lg:w-auto">
                    <Link href={`/search?to=${a.id}`} className="group block rounded-[28px] outline-offset-4">
                      <div className="rounded-[46%/35%] bg-[linear-gradient(160deg,var(--glass-edge),transparent_60%)] p-1.75 shadow-(--shadow-panel) ring-1 ring-rule">
                        <DestinationPhoto code={a.code} className="w-full transition-transform duration-500 ease-out-soft group-hover:-translate-y-1" />
                      </div>
                      <p className="mt-4 text-center font-semiwide font-semibold group-hover:text-accent">{shortCity(a.city)}</p>
                      <p className="text-center text-[0.8125rem] text-ink-3">
                        <span className="code text-ink-2">{a.code}</span> {a.city.split(",")[1]?.trim()}
                      </p>
                    </Link>
                  </li>
                ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------------------ the network */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="network-title">
        <div className="glass grid overflow-hidden rounded-4xl lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col justify-between gap-8 p-7 sm:p-10">
            <div>
              <h2 id="network-title" className="display-l">
                {s ? `${s.airports} airports, ${s.heliports} city heliports` : "Airports and city heliports"}
              </h2>
              <p className="mt-4 max-w-120 text-ink-2">
                Fly between commercial airports, island airstrips and helipads in Metro Manila and Tagaytay, or charter to Hong Kong and Singapore. Flight times come from the
                great-circle distance and each aircraft&apos;s cruise speed.
              </p>
            </div>
            <MapLegend />
            {s && (
              <dl className="grid grid-cols-3 gap-3 border-t border-rule pt-6">
                {(
                  [
                    ["Aircraft listed", s.aircraft],
                    ["Verified operators", s.operators],
                    ["Flights completed", s.completedFlights],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <dd className="font-wide text-[1.6rem] font-normal leading-none">{v.toLocaleString("en-PH")}</dd>
                    <dt className="mt-2 text-[0.8125rem] text-ink-3">{k}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div className="relative min-h-105 border-t border-rule lg:min-h-160 lg:border-l lg:border-t-0">
            {list.length > 0 ? (
              <ChartMap
                airports={points}
                routes={routes}
                fit={PH_FRAME}
                width={760}
                height={900}
                animateRoutes
                flyAlong={FLY_ALONG}
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full"
                label="Chart of the Philippines showing FLYNX airports, city heliports and sample charter routes from Manila"
              />
            ) : (
              <Skeleton className="absolute inset-0 rounded-none" />
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ from the fleet */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="fleet-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="fleet-title" className="display-l">
            From the fleet
          </h2>
          <Link href="/fleet" className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">
            Browse every aircraft
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-8">
          {featured.data ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 max-sm:[&>*:nth-child(n+4)]:hidden">
              {featured.data.slice(0, 6).map((a) => (
                <AircraftCard key={a.id} aircraft={a} href={`/fleet/${a.id}`} />
              ))}
            </div>
          ) : featured.error ? (
            <p className="text-sm text-danger">{featured.error.message}</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-88 rounded-[26px]" />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------ how booking works: a real sequence, drawn as a flight plan */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="steps-title">
        <h2 id="steps-title" className="display-l">
          How booking works
        </h2>
        <ol className="relative mt-12 grid gap-10 md:grid-cols-4 md:gap-8">
          <span aria-hidden className="absolute left-[1.15rem] top-2 h-[calc(100%-1rem)] border-l border-dashed border-rule-strong md:left-2 md:right-8 md:top-[1.15rem] md:h-0 md:w-auto md:border-l-0 md:border-t" />
          {[
            ["Search a route and time", "Pick the airports, when you want to leave and how many are flying. You only see aircraft that are free, in range and crewed by a licensed pilot."],
            ["Hold the aircraft", "Reserving holds the aircraft for 30 minutes, so nobody else can take that time while you pay."],
            ["Pay your way", "Use a card, GCash, Maya, GrabPay, a bank transfer, crypto or your FLYNX wallet. You get a receipt by email."],
            ["Board with your e-ticket", "Show the QR code on your e-ticket at the terminal. The operator scans it to check your booking."],
          ].map(([title, body], i) => (
            <li key={title} className="relative grid grid-cols-[auto_1fr] gap-x-5 md:block">
              <span
                className={cx(
                  "relative grid size-[2.3rem] place-items-center rounded-full font-wide text-[0.95rem] font-semibold",
                  i === 3 ? "bg-accent text-accent-ink" : "glass-raised text-ink",
                )}
              >
                {i + 1}
              </span>
              <div className="md:mt-6">
                <h3 className="font-semiwide text-[1.05rem] font-semibold">{title}</h3>
                <p className="mt-2 text-[0.9rem] text-ink-2">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ fine print in plain words */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="fine-title">
        <h2 id="fine-title" className="display-l">
          Before you book
        </h2>
        <div className="glass mt-10 grid rounded-[28px] md:grid-cols-3">
          <FinePrint title="How the fare is worked out">
            The aircraft&apos;s hourly rate times the flight time, rounded up to the next six minutes with a one-hour minimum per leg. Trip insurance adds ₱1,500 per passenger per leg.
            {maxDiscount > 0 && ` Members save ${minDiscount}% to ${maxDiscount}% on the base fare.`}
          </FinePrint>
          <FinePrint title="If your plans change">
            Cancel 48 hours or more before departure for a full refund, or between 24 and 48 hours for half. Closer than 24 hours, contact the operator. If an operator cancels, you always
            get everything back.
          </FinePrint>
          <FinePrint title="Points on every flight">
            {rule.data
              ? `Earn ${rule.data.pointsPer100Php} point${rule.data.pointsPer100Php === 1 ? "" : "s"} for every ₱100 you fly, more with a membership. Spend them from ${rule.data.minRedeemPoints.toLocaleString("en-PH")} points at ₱${rule.data.pesoValuePerPoint} each, on up to ${rule.data.maxRedeemPercent}% of a fare.`
              : "Earn points for every peso you fly and spend them on your next fare."}
          </FinePrint>
        </div>
        {maxDiscount > 0 && (
          <p className="mt-5 text-sm text-ink-2">
            <Link href="/membership" className="font-semibold text-blue hover:underline">
              Compare memberships
            </Link>{" "}
            to see the discount and points on each plan.
          </p>
        )}
      </section>

      {/* ------------------------------------------------------------ operators */}
      <section className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="operators-title">
        <div className="glass grid overflow-hidden rounded-4xl md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="p-7 sm:p-10">
            <h2 id="operators-title" className="display-l max-w-[16ch]">
              Own or manage an aircraft?
            </h2>
            <p className="mt-4 max-w-xl text-ink-2">
              List it on FLYNX. You set the hourly rate and keep 90% of every fare. We handle search, payments, tickets and passenger details, and your crew sees every booking.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/owner/register" size="lg">
                Register as an operator
              </ButtonLink>
              <Link href="/owner/login" className={buttonClass("secondary", "lg")}>
                Operator sign-in
              </Link>
            </div>
          </div>
          <div className="relative min-h-56 border-t border-rule md:border-l md:border-t-0">
            <AircraftArt kind="jet-heavy" fit="slice" bank={-6} zoom={0.74} className="absolute inset-0 h-full w-full" />
          </div>
        </div>
      </section>
    </>
  );
}

function FinePrint({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-rule p-6 sm:p-8 not-first:border-t md:not-first:border-l md:not-first:border-t-0">
      <h3 className="font-semiwide font-semibold">{title}</h3>
      <p className="mt-2.5 text-[0.9rem] text-ink-2">{children}</p>
    </div>
  );
}

function MapLegend({ className }: { className?: string }) {
  return (
    <ul className={cx("space-y-2 text-[0.8125rem] text-ink-2", className)}>
      <li className="flex items-center gap-2.5">
        <svg viewBox="-9 -9 18 18" className="size-4" aria-hidden>
          <g stroke="var(--color-blue)" strokeWidth="1.7">
            <circle r="4.2" fill="var(--color-surface-solid)" />
            {[0, 90, 180, 270].map((d) => (
              <line key={d} y1={-4.2} y2={-6.8} transform={`rotate(${d})`} />
            ))}
          </g>
        </svg>
        Airport
      </li>
      <li className="flex items-center gap-2.5">
        <svg viewBox="-8 -8 16 16" className="size-4" aria-hidden>
          <circle r="6" fill="var(--color-surface-solid)" stroke="var(--color-accent)" strokeWidth="1.6" />
          <text textAnchor="middle" y="2.8" fontSize="8" fontWeight="700" fill="var(--color-accent)">
            H
          </text>
        </svg>
        Heliport, helicopters only
      </li>
      <li className="flex items-center gap-2.5">
        <span className="h-0.5 w-4 rounded bg-accent" aria-hidden />
        Sample charter routes from Manila
      </li>
    </ul>
  );
}
