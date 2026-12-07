"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AircraftGlyph } from "@/components/aircraft-glyph";
import { ChartMap, airportPoint, type MapRoute } from "@/components/chart-map";
import { FlightSearchForm, readSearchParams, shortCity, toSearchParams } from "@/components/flight-search";
import { ButtonLink, LoadingBlock } from "@/components/ui";
import { peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { categoryLabel } from "@/lib/labels";
import type { Aircraft, Airport, PublicStats, RewardRule, SubscriptionTier } from "@/lib/types";

// Sample routes drawn on the home chart: everyday charters out of Manila, plus the two international ones.
const HERO_ROUTES = ["MPH", "ENI", "USU", "IAO", "TAG", "CEB", "DVO", "LAO", "HKG", "SIN"];
const HERO_FLY_ALONG = "IAO";
const PH_FRAME: [number, number][] = [
  [117.2, 5.2],
  [126.6, 20.4],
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

  const s = stats.data;
  const paidTiers = (tiers.data ?? []).filter((t) => t.monthlyFee > 0);
  const maxDiscount = paidTiers.length ? Math.max(...paidTiers.map((t) => t.discountPercent)) : 0;
  const minDiscount = paidTiers.length ? Math.min(...paidTiers.map((t) => t.discountPercent)) : 0;

  return (
    <>
      {/* ------------------------------------------------------------ hero: the chart */}
      <section className="relative overflow-hidden border-b border-rule">
        <div className="absolute inset-y-0 right-0 hidden w-[52%] lg:block" aria-hidden={!list.length}>
          {list.length > 0 && (
            <ChartMap
              airports={points}
              routes={routes}
              fit={PH_FRAME}
              width={760}
              height={900}
              animateRoutes
              flyAlong={HERO_FLY_ALONG}
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
              label="Chart of the Philippines showing FLYNX airports, city heliports and sample charter routes from Manila"
            />
          )}
          <MapLegend className="absolute bottom-6 left-6" />
        </div>

        <div className="relative mx-auto max-w-[1240px] px-5 pb-14 pt-12 sm:px-8 lg:pb-20 lg:pt-20">
          <div className="max-w-[36rem] lg:max-w-[45%]">
            <h1 className="font-wide text-[2.4rem] font-black leading-[0.98] tracking-[-0.015em] sm:text-[3.1rem] lg:text-[2.7rem] xl:text-[3.2rem]">
              Private flights,
              <br className="hidden sm:block" /> island to island.
            </h1>
            <p className="mt-6 max-w-[30rem] text-[1.0625rem] leading-relaxed text-ink-2">
              Charter a whole jet, turboprop or helicopter between {s ? `${s.airports} airports and ${s.heliports} city heliports` : "airports and city heliports"} across
              the Philippines. You see the full fare before you book, the aircraft is held for you while you pay, and you can follow the flight live.
            </p>

            <div className="mt-8 rounded-[var(--radius-panel)] border border-rule bg-surface p-5 shadow-[0_1px_0_rgb(19_40_75/0.04)] sm:p-6">
              {airports.data ? (
                <FlightSearchForm
                  airports={airports.data}
                  initial={readSearchParams(new URLSearchParams())}
                  onSearch={(v) => router.push(`/search?${toSearchParams(v).toString()}`)}
                />
              ) : airports.error ? (
                <p className="text-sm text-danger">{airports.error.message}</p>
              ) : (
                <LoadingBlock lines={5} />
              )}
            </div>
          </div>
        </div>

        {/* Smaller chart under the form on phones and tablets */}
        {list.length > 0 && (
          <div className="relative h-[420px] border-t border-rule lg:hidden">
            <ChartMap
              airports={points}
              routes={routes}
              fit={PH_FRAME}
              width={760}
              height={900}
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
              label="Chart of the Philippines showing FLYNX airports and sample routes from Manila"
            />
            <MapLegend className="absolute bottom-4 left-4" />
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------ by kind of trip */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8">
        <h2 className="font-semiwide text-[1.75rem] font-extrabold leading-tight">Choose the aircraft for the trip</h2>
        <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {(
            [
              {
                cat: "JET" as const,
                count: s?.jets,
                title: "Jets for distance",
                body: "Cross the country in about an hour, or fly nonstop to Hong Kong and Singapore in a quiet cabin with room to work.",
              },
              {
                cat: "HELICOPTER" as const,
                count: s?.helicopters,
                title: "Helicopters for the city",
                body: "Lift off from Makati or BGC and skip the traffic to Tagaytay, Clark or the coast. City heliports take helicopters only.",
              },
              {
                cat: "TURBOPROP" as const,
                count: s?.turboprops,
                title: "Turboprops for island strips",
                body: "Short runways like El Nido, Coron and Siargao suit these efficient aircraft, with more seats for the price.",
              },
            ] as const
          ).map((c) => (
            <article key={c.cat} className="border-t-2 border-ink pt-5">
              <AircraftGlyph category={c.cat} className="size-16 text-ink" />
              <h3 className="mt-4 font-semiwide text-xl font-bold">{c.title}</h3>
              <p className="mt-2 text-ink-2">{c.body}</p>
              <Link href={`/fleet?cat=${c.cat}`} className="mt-4 inline-block font-bold text-blue hover:underline">
                {c.count !== undefined ? `See ${c.count} ${categoryLabel[c.cat].toLowerCase()}${c.count === 1 ? "" : "s"}` : `See ${categoryLabel[c.cat].toLowerCase()}s`}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ featured aircraft as a spec sheet */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-semiwide text-[1.75rem] font-extrabold leading-tight">From the fleet</h2>
          <Link href="/fleet" className="font-bold text-blue hover:underline">
            Browse every aircraft
          </Link>
        </div>
        <div className="mt-6 overflow-x-auto">
          {featured.data ? (
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <caption className="sr-only">Featured aircraft and their specifications</caption>
              <thead>
                <tr className="text-left text-[0.75rem] text-ink-3">
                  <th className="border-b border-rule py-2.5 pr-4 font-bold" scope="col">
                    Aircraft
                  </th>
                  <th className="border-b border-rule px-4 py-2.5 font-bold" scope="col">
                    Based at
                  </th>
                  <th className="border-b border-rule px-4 py-2.5 text-right font-bold" scope="col">
                    Seats
                  </th>
                  <th className="border-b border-rule px-4 py-2.5 text-right font-bold" scope="col">
                    Cruise
                  </th>
                  <th className="border-b border-rule px-4 py-2.5 text-right font-bold" scope="col">
                    Range
                  </th>
                  <th className="border-b border-rule py-2.5 pl-4 text-right font-bold" scope="col">
                    Per flight hour
                  </th>
                </tr>
              </thead>
              <tbody>
                {featured.data.map((a) => (
                  <tr key={a.id} className="group">
                    <td className="border-b border-rule py-4 pr-4">
                      <Link href={`/fleet/${a.id}`} className="flex items-center gap-4">
                        <AircraftGlyph category={a.category} className="size-11 shrink-0 text-ink" />
                        <span>
                          <span className="block font-bold group-hover:text-magenta">{a.model}</span>
                          <span className="text-ink-3">
                            <span className="code text-ink-2">{a.registrationNo}</span>, {a.operatorName}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="border-b border-rule px-4 py-4 text-ink-2">
                      <span className="code text-ink">{a.homeAirport.code}</span> {shortCity(a.homeAirport.city)}
                    </td>
                    <td className="tnum border-b border-rule px-4 py-4 text-right">{a.seatCapacity}</td>
                    <td className="tnum border-b border-rule px-4 py-4 text-right">{a.cruiseSpeedKts} kt</td>
                    <td className="tnum border-b border-rule px-4 py-4 text-right">{a.rangeNm.toLocaleString("en-PH")} nm</td>
                    <td className="tnum border-b border-rule py-4 pl-4 text-right font-bold">{peso(a.hourlyRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : featured.error ? (
            <p className="text-sm text-danger">{featured.error.message}</p>
          ) : (
            <LoadingBlock lines={6} />
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------ how booking works (a real sequence) */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8">
        <h2 className="font-semiwide text-[1.75rem] font-extrabold leading-tight">How booking works</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-4">
          {[
            ["Search a route and time", "Pick the airports, when you want to leave and how many are flying. You only see aircraft that are free, in range and crewed by a licensed pilot."],
            ["Hold the aircraft", "Reserving holds the aircraft for 30 minutes, so nobody else can take that time while you pay."],
            ["Pay your way", "Use a card, GCash, Maya, GrabPay, a bank transfer, crypto or your FLYNX wallet. You get a receipt by email."],
            ["Board with your e-ticket", "Show the QR code on your e-ticket at the terminal. The operator scans it to check your booking."],
          ].map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[auto_1fr] gap-x-4 md:block">
              <span className="font-wide text-[2.25rem] font-black leading-none text-magenta md:block">{i + 1}</span>
              <div className="md:mt-4">
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1.5 text-sm text-ink-2">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ fine print in plain words */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8">
        <h2 className="font-semiwide text-[1.75rem] font-extrabold leading-tight">Before you book</h2>
        <div className="mt-8 grid gap-x-12 gap-y-8 border-t border-rule pt-8 md:grid-cols-3">
          <div>
            <h3 className="font-bold">How the fare is worked out</h3>
            <p className="mt-2 text-sm text-ink-2">
              The aircraft&apos;s hourly rate times the flight time, rounded up to the next six minutes with a one-hour minimum per leg. Trip insurance adds ₱1,500 per passenger per
              leg.{maxDiscount > 0 && ` Members save ${minDiscount}% to ${maxDiscount}% on the base fare.`}
            </p>
          </div>
          <div>
            <h3 className="font-bold">If your plans change</h3>
            <p className="mt-2 text-sm text-ink-2">
              Cancel 48 hours or more before departure for a full refund, or between 24 and 48 hours for half. Closer than 24 hours, contact the operator. If an operator cancels, you
              always get everything back.
            </p>
          </div>
          <div>
            <h3 className="font-bold">Points on every flight</h3>
            <p className="mt-2 text-sm text-ink-2">
              {rule.data
                ? `Earn ${rule.data.pointsPer100Php} point${rule.data.pointsPer100Php === 1 ? "" : "s"} for every ₱100 you fly, more with a membership. Spend them from ${rule.data.minRedeemPoints.toLocaleString("en-PH")} points at ₱${rule.data.pesoValuePerPoint} each, on up to ${rule.data.maxRedeemPercent}% of a fare.`
                : "Earn points for every peso you fly and spend them on your next fare."}
            </p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ operators */}
      <section className="mx-auto mt-20 max-w-[1240px] px-5 sm:px-8">
        <div className="grid gap-8 rounded-[var(--radius-panel)] bg-ink px-6 py-10 text-white sm:px-10 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <h2 className="font-semiwide text-[1.75rem] font-extrabold leading-tight">Own or manage an aircraft?</h2>
            <p className="mt-3 max-w-xl text-white/75">
              List it on FLYNX. You set the hourly rate and keep 90% of every fare. We handle search, payments, tickets and passenger details, and your crew sees every booking.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <ButtonLink href="/owner/register" size="lg">
              Register as an operator
            </ButtonLink>
            <Link href="/owner/login" className="inline-flex h-12 items-center rounded-[var(--radius-control)] border border-white/30 px-5 text-[0.9375rem] font-bold hover:bg-white/10">
              Operator sign-in
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function MapLegend({ className }: { className?: string }) {
  return (
    <div className={`rounded-[var(--radius-control)] border border-rule bg-surface/95 px-3.5 py-3 text-[0.75rem] text-ink-2 ${className ?? ""}`}>
      <ul className="space-y-1.5">
        <li className="flex items-center gap-2">
          <svg viewBox="-9 -9 18 18" className="size-4" aria-hidden>
            <g stroke="var(--color-blue)" strokeWidth="1.7">
              <circle r="4.2" fill="#fff" />
              {[0, 90, 180, 270].map((d) => (
                <line key={d} y1={-4.2} y2={-6.8} transform={`rotate(${d})`} />
              ))}
            </g>
          </svg>
          Airport
        </li>
        <li className="flex items-center gap-2">
          <svg viewBox="-8 -8 16 16" className="size-4" aria-hidden>
            <circle r="6" fill="#fff" stroke="var(--color-magenta)" strokeWidth="1.6" />
            <text textAnchor="middle" y="2.8" fontSize="8" fontWeight="700" fill="var(--color-magenta)">
              H
            </text>
          </svg>
          Heliport, helicopters only
        </li>
        <li className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded bg-magenta" aria-hidden />
          Sample charter routes from Manila
        </li>
      </ul>
    </div>
  );
}
