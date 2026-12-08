"use client";

import { ArrowUpRight, Info } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AircraftCard } from "@/components/aircraft-row";
import { ChartMap, airportPoint, type MapRoute } from "@/components/chart-map";
import { DestinationPhoto } from "@/components/destination-photo";
import { shortCity } from "@/components/flight-search";
import { AnimatedIcon } from "@/components/animated-icon";
import { ButtonLink, Skeleton, buttonClass, cx } from "@/components/ui";
import { duration, peso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { CATEGORY_PHOTOS, OPERATOR_PHOTO } from "@/lib/aircraft-photos";
import { HERO_PHOTO } from "@/lib/place-photos";
import { reveal } from "@/lib/reveal";
import traveller1 from "@/assets/people/traveller-1.jpg";
import traveller2 from "@/assets/people/traveller-2.jpg";
import traveller3 from "@/assets/people/traveller-3.jpg";
import traveller4 from "@/assets/people/traveller-4.jpg";
import traveller5 from "@/assets/people/traveller-5.jpg";
import type { Aircraft, Airport, Paged, PublicStats, RewardRule, SubscriptionTier } from "@/lib/types";

// Sample routes drawn on the chart: everyday charters out of Manila, plus the two international ones.
const HERO_ROUTES = ["MPH", "ENI", "USU", "IAO", "TAG", "CEB", "DVO", "LAO", "HKG", "SIN"];
const FLY_ALONG = "IAO";
const PH_FRAME: [number, number][] = [
  [117.2, 5.2],
  [126.6, 20.4],
];
// Island airstrips people most often charter to from Manila.
const WINDOWS = ["ENI", "USU", "MPH", "IAO", "TAG", "BAG"];
// The worked fare example: a 72-minute flight, already a multiple of the six-minute billing step.
const EXAMPLE_MINUTES = 72;

type Category = "JET" | "HELICOPTER";

/** The cheapest bookable aircraft of one type, plus how many there are. */
function useCategoryFacts(category: Category) {
  const cheapest = useApi<Paged<Aircraft>>("/api/aircraft", { category, pageSize: 1 }, { auth: false });
  return {
    cheapest: cheapest.data?.items[0],
    count: cheapest.data?.totalCount,
  };
}

const TYPES: {
  cat: Category;
  name: string;
  plural: string;
  title: string;
  body: string;
  goodFor: string[];
}[] = [
  {
    cat: "JET",
    name: "Jet",
    plural: "jets",
    title: "Private jets",
    body: "Fast, quiet and pressurised. Cross the country in about an hour, or fly nonstop to Hong Kong or Singapore with room to work on the way.",
    goodFor: ["Manila to Cebu, Davao or Bacolod and back the same day", "Family trips to Palawan or Siargao", "Hong Kong and Singapore"],
  },
  {
    cat: "HELICOPTER",
    name: "Helicopter",
    plural: "helicopters",
    title: "Helicopters",
    body: "Take off from a helipad in Makati or BGC and skip the traffic. Helicopters are the only aircraft that can use the city heliports.",
    goodFor: ["Makati or BGC to Tagaytay Highlands in about 20 minutes", "Clark and Subic Bay", "Short hops between nearby islands"],
  },
];

export default function HomePage() {
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  const stats = useApi<PublicStats>("/api/reports/public-stats", undefined, { auth: false });
  const featured = useApi<Aircraft[]>("/api/aircraft/featured", undefined, { auth: false });
  const tiers = useApi<SubscriptionTier[]>("/api/subscription-tiers", undefined, { auth: false });
  const rule = useApi<RewardRule | undefined>("/api/reward-rules/active", undefined, { auth: false });
  const facts = { JET: useCategoryFacts("JET"), HELICOPTER: useCategoryFacts("HELICOPTER") };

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
  const example = facts.HELICOPTER.cheapest ?? facts.JET.cheapest;
  const delay = (ms: number) => ({ animationDelay: `${ms}ms` });

  return (
    <>
      {/* ------------------------------------------------------------ hero: a private jet under the night sky */}
      <section className="relative -mt-19 overflow-hidden bg-[#0a1329] text-white" aria-labelledby="hero-title">
        {/* On wide screens the picture sits to the right, so the jet stays clear of the headline; its night sky fades into the navy. */}
        <div className="hero-photo absolute inset-0 lg:left-[40%]">
          <Image src={HERO_PHOTO.src} alt="" fill priority placeholder="blur" sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover object-[50%_80%]" />
          <div aria-hidden className="absolute inset-y-0 left-0 hidden w-2/5 bg-linear-to-r from-[#0a1329] to-transparent lg:block" />
        </div>
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(100deg,rgb(6_13_36/0.78)_0%,rgb(6_13_36/0.4)_48%,transparent_75%)]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-[#0a1329]/85 to-transparent" />

        <div className="relative mx-auto flex min-h-[max(44rem,100svh)] max-w-310 flex-col justify-center px-5 pb-14 pt-32 sm:px-8 lg:pb-16">
          <h1 id="hero-title" className="display-xl rise-in max-w-[12ch]">
            Rent a private jet or helicopter by the hour.
          </h1>
          <p className="rise-in mt-6 max-w-136 text-[1.0625rem] leading-relaxed text-white/80" style={delay(160)}>
            The whole aircraft and its crew are yours for the trip. Leave when you want, from {s ? `${s.airports} airports and ${s.heliports} city heliports` : "airports and city heliports"}{" "}
            across the Philippines, and see the full price before you pay.
          </p>
          <div className="rise-in mt-8 flex flex-wrap gap-3" style={delay(300)}>
            <ButtonLink icon="plane" href="/search" size="lg">
              Plan a charter
            </ButtonLink>
            <Link href="/fleet" className={buttonClass("glass", "lg")}>
              Browse the fleet
              <AnimatedIcon name="arrow-right" className="size-[1.125rem]" />
            </Link>
          </div>
          <TrustedBy style={delay(440)} />
        </div>
        <ScrollCue />
        <HeroCredit />
      </section>

      {/* ------------------------------------------------------------ popular charters */}
      {(windows.length > 0 || airports.loading) && (
        <section ref={reveal} data-reveal className="pt-24" aria-labelledby="windows-title">
          <div className="mx-auto max-w-310 px-5 sm:px-8">
            <h2 id="windows-title" className="display-l max-w-[20ch]">
              Popular charters from Manila
            </h2>
            <p className="mt-4 max-w-xl text-ink-2">
              Every charter flies direct and lands right at the island, with no connection on the way. Choose a destination to see which aircraft can take you there.
            </p>
          </div>
          <ul ref={reveal} data-reveal className="scrollbar-none mx-auto mt-10 flex max-w-310 snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:scroll-px-8 sm:px-8 lg:grid lg:grid-cols-6 lg:gap-5 lg:overflow-visible">
            {windows.length === 0
              ? WINDOWS.map((c) => (
                  <li key={c} className="w-40 shrink-0 lg:w-auto">
                    <Skeleton className="aspect-3/4 rounded-[44%/33%]" />
                  </li>
                ))
              : windows.map((a) => (
                  <li key={a.id} className="w-40 shrink-0 snap-start lg:w-auto">
                    <Link href={`/search?${mnl ? `from=${mnl.id}&` : ""}to=${a.id}`} className="group block rounded-[28px] outline-offset-4">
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

      {/* ------------------------------------------------------------ jets and helicopters */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="types-title">
        <h2 id="types-title" className="display-l max-w-[20ch]">
          Choose the aircraft, then the trip
        </h2>
        <p className="mt-4 max-w-xl text-ink-2">
          You rent the aircraft, not a seat. Everyone you bring flies together, up to the number of seats on board, and the price stays the same however many come.
        </p>
        <div ref={reveal} data-reveal className="mt-10 grid gap-5 lg:grid-cols-2">
          {TYPES.map((t) => {
            const f = facts[t.cat];
            return (
              <article key={t.cat} className="glass flex flex-col overflow-hidden rounded-4xl p-2">
                <div className="relative aspect-16/7 w-full overflow-hidden rounded-[26px]">
                  <Image src={CATEGORY_PHOTOS[t.cat]} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" placeholder="blur" className="object-cover" />
                </div>
                <div className="flex flex-1 flex-col px-5 pb-6 pt-6 sm:px-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-semiwide text-[1.5rem] font-semibold">{t.title}</h3>
                    {f.cheapest && (
                      <p className="text-[0.875rem] text-ink-2">
                        From <span className="font-semiwide text-[1.05rem] font-[620] text-ink">{peso(f.cheapest.hourlyRate)}</span> per flight hour
                      </p>
                    )}
                  </div>
                  <p className="mt-3 max-w-[60ch] text-ink-2">{t.body}</p>
                  <h4 className="mt-6 text-[0.8125rem] font-[560] text-ink-3">Good for</h4>
                  <ul className="mt-2 space-y-1.5">
                    {t.goodFor.map((g) => (
                      <li key={g} className="flex gap-2.5 text-[0.9375rem]">
                        <span aria-hidden className="mt-[0.6em] h-px w-3 shrink-0 bg-accent" />
                        {g}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                    <ButtonLink icon="arrow-right" href={`/fleet?cat=${t.cat}`} variant="secondary">
                      {f.count !== undefined ? `See ${f.count} ${f.count === 1 ? t.name.toLowerCase() : t.plural}` : `See ${t.plural}`}
                    </ButtonLink>
                    <Link href={`/search?cat=${t.cat}`} className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">
                      Plan a {t.name.toLowerCase()} charter
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {s !== undefined && s.turboprops > 0 && (
          <p className="mt-5 text-sm text-ink-2">
            For short island runways like Coron and El Nido, operators also list{" "}
            <Link href="/fleet?cat=TURBOPROP" className="font-semibold text-blue hover:underline">
              {s.turboprops} turboprop{s.turboprops === 1 ? "" : "s"}
            </Link>
            .
          </p>
        )}
      </section>

      {/* ------------------------------------------------------------ how the price works */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="price-title">
        <div ref={reveal} data-reveal className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-16">
          <div>
            <h2 id="price-title" className="display-l max-w-[16ch]">
              One hourly rate, no hidden fees
            </h2>
            <dl className="mt-8 grid gap-6 sm:grid-cols-2">
              <PriceRule term="Billed by flight time">Each aircraft has one rate per flight hour. Time is rounded up to the next six minutes, with a one-hour minimum for each leg.</PriceRule>
              <PriceRule term="Flight time you can check">We work it out from the distance between the two airports and the aircraft&apos;s cruise speed, so you see it before you book.</PriceRule>
              <PriceRule term="Optional trip insurance">₱1,500 per passenger for each leg, added only if you ask for it.</PriceRule>
              <PriceRule term="Members pay less">
                {maxDiscount > 0 ? (
                  <>
                    Memberships take {minDiscount}% to {maxDiscount}% off the base fare.{" "}
                    <Link href="/membership" className="font-semibold text-blue hover:underline">
                      Compare plans
                    </Link>
                  </>
                ) : (
                  "Memberships take a percentage off the base fare."
                )}
              </PriceRule>
            </dl>
          </div>

          {/* A worked example from a real listing, laid out like a charter quote. */}
          <figure className="glass-raised rounded-sheet p-6 sm:p-7">
            {example ? (
              <>
                <figcaption className="text-[0.8125rem] text-ink-3">Example quote</figcaption>
                <p className="mt-1 font-semiwide text-[1.2rem] font-semibold">{example.model}</p>
                <p className="text-sm text-ink-2">
                  {example.seatCapacity} seats, based at <span className="code text-ink">{example.homeAirport.code}</span> {shortCity(example.homeAirport.city)}
                </p>
                <dl className="mt-6 space-y-2.5 border-t border-dashed border-rule-strong pt-5 text-[0.9375rem]">
                  <QuoteLine term="Hourly rate" value={peso(example.hourlyRate)} />
                  <QuoteLine term="Flight time, one way" value={duration(EXAMPLE_MINUTES)} />
                  <QuoteLine term="Passengers" value={`Up to ${example.seatCapacity}, same price`} />
                </dl>
                <div className="mt-5 flex items-baseline justify-between border-t border-rule-strong pt-5">
                  <span className="font-semibold">Base fare</span>
                  <span className="font-wide text-[1.6rem] leading-none">{peso((example.hourlyRate * EXAMPLE_MINUTES) / 60)}</span>
                </div>
                <p className="mt-3 text-[0.8125rem] text-ink-3">Before any membership discount, points or insurance.</p>
              </>
            ) : (
              <Skeleton className="h-72 rounded-panel" />
            )}
          </figure>
        </div>
      </section>

      {/* ------------------------------------------------------------ from the fleet */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="fleet-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="fleet-title" className="display-l">
              In the hangar
            </h2>
            <p className="mt-3 max-w-xl text-ink-2">Every listing is run by a verified operator and crewed by a licensed pilot. The rate shown is for the whole aircraft.</p>
          </div>
          <Link href="/fleet" className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">
            Browse every aircraft
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div ref={reveal} data-reveal className="mt-8">
          {featured.data ? (
            <div ref={reveal} data-reveal className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.data
                .filter((a) => a.category !== "TURBOPROP")
                .slice(0, 4)
                .map((a) => (
                  <AircraftCard key={a.id} aircraft={a} href={`/fleet/${a.id}`} />
                ))}
            </div>
          ) : featured.error ? (
            <p className="text-sm text-danger">{featured.error.message}</p>
          ) : (
            <div ref={reveal} data-reveal className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-88 rounded-[26px]" />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------ how renting works: a real sequence */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="steps-title">
        <h2 id="steps-title" className="display-l">
          How renting an aircraft works
        </h2>
        <ol ref={reveal} data-reveal className="relative mt-12 grid gap-10 md:grid-cols-4 md:gap-8">
          <span aria-hidden className="absolute left-[1.15rem] top-2 h-[calc(100%-1rem)] border-l border-dashed border-rule-strong md:left-2 md:right-8 md:top-[1.15rem] md:h-0 md:w-auto md:border-l-0 md:border-t" />
          {[
            ["Tell us the trip", "Choose where you leave from, where you're going, when, and how many are flying. Add a return leg for a round trip."],
            ["Pick your aircraft", "You only see jets and helicopters that are free at that time, can fly that far and have a licensed pilot, each with its full price."],
            ["Hold it and pay", "Reserving holds the aircraft for 30 minutes while you pay by card, QR Ph, bank transfer, crypto or your FLYNX wallet."],
            ["Board and fly", "Show the QR code on your e-ticket at the terminal, then follow the flight live once you're in the air."],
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

      {/* ------------------------------------------------------------ the network */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="network-title">
        <div className="glass grid overflow-hidden rounded-4xl lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col justify-between gap-8 p-7 sm:p-10">
            <div>
              <h2 id="network-title" className="display-l">
                Where you can fly
              </h2>
              <p className="mt-4 max-w-120 text-ink-2">
                {s ? `${s.airports} airports and ${s.heliports} city heliports` : "Airports and city heliports"}: commercial airports, island airstrips and helipads in Metro Manila
                and Tagaytay, plus Hong Kong and Singapore by jet.
              </p>
            </div>
            <MapLegend />
            {s && (
              <dl className="grid grid-cols-3 gap-3 border-t border-rule pt-6">
                {(
                  [
                    ["Aircraft for rent", s.aircraft],
                    ["Verified operators", s.operators],
                    ["Charters flown", s.completedFlights],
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

      {/* ------------------------------------------------------------ fine print in plain words */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="fine-title">
        <h2 id="fine-title" className="display-l">
          Before you book
        </h2>
        <div className="glass mt-10 grid rounded-[28px] md:grid-cols-2">
          <FinePrint title="If your plans change">
            Cancel 48 hours or more before departure for a full refund, or between 24 and 48 hours for half. Closer than 24 hours, contact the operator. If an operator cancels, you always
            get everything back.
          </FinePrint>
          <FinePrint title="Points on every charter">
            {rule.data
              ? `Earn ${rule.data.pointsPer100Php} point${rule.data.pointsPer100Php === 1 ? "" : "s"} for every ₱100 you spend, more with a membership. Spend them from ${rule.data.minRedeemPoints.toLocaleString("en-PH")} points at ₱${rule.data.pesoValuePerPoint} each, on up to ${rule.data.maxRedeemPercent}% of a fare.`
              : "Earn points for every peso you spend and use them on your next charter."}
          </FinePrint>
        </div>
      </section>

      {/* ------------------------------------------------------------ operators */}
      <section ref={reveal} data-reveal className="mx-auto max-w-310 px-5 pt-24 sm:px-8" aria-labelledby="operators-title">
        <div className="glass grid overflow-hidden rounded-4xl md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="p-7 sm:p-10">
            <h2 id="operators-title" className="display-l max-w-[16ch]">
              Own or manage an aircraft?
            </h2>
            <p className="mt-4 max-w-xl text-ink-2">
              Rent it out on FLYNX. You set the hourly rate and keep 90% of every fare. We handle search, payments, tickets and passenger details, and your crew sees every booking.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink icon="user-plus" href="/owner/register" size="lg">
                Register as an operator
              </ButtonLink>
              <Link href="/owner/login" className={buttonClass("secondary", "lg")}>
                <AnimatedIcon name="log-in" className="size-[1.125rem]" />
                Operator sign-in
              </Link>
            </div>
          </div>
          <div className="relative min-h-56 border-t border-rule md:border-l md:border-t-0">
            <Image src={OPERATOR_PHOTO} alt="" fill sizes="(min-width: 768px) 560px, 100vw" placeholder="blur" className="object-cover" />
          </div>
        </div>
      </section>
    </>
  );
}

// Placeholder stock portraits (Unsplash License) for the overlapping avatar stack. Decorative only: they are not real customers.
const TRAVELLERS = [traveller1, traveller2, traveller3, traveller4, traveller5];

/** A row of overlapping avatar photos with a short line of social proof. */
function TrustedBy({ style }: { style?: React.CSSProperties }) {
  return (
    <div className="rise-in mt-7 flex items-center gap-3" style={style}>
      <div aria-hidden className="flex -space-x-2">
        {TRAVELLERS.map((src, i) => (
          <Image key={i} src={src} alt="" sizes="28px" className="size-7 rounded-full object-cover ring-2 ring-[#0a1329]" />
        ))}
        <span className="grid size-7 place-items-center rounded-full bg-white/15 text-[0.6875rem] font-semibold text-white ring-2 ring-[#0a1329] backdrop-blur">
          +
        </span>
      </div>
      <p className="text-[0.8125rem] leading-snug text-white/70">
        <span className="font-semibold text-white">Trusted by thousands</span> of travellers across the Philippines
      </p>
    </div>
  );
}

/** A mouse outline with a sliding dot at the foot of the hero. Clicking it scrolls to the next section; it fades once the page moves. */
function ScrollCue() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const onScroll = () => setHidden(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      aria-label="Scroll to the next section"
      onClick={(e) => e.currentTarget.closest("section")?.nextElementSibling?.scrollIntoView({ behavior: "smooth" })}
      className={cx(
        "fade-in absolute bottom-5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-full px-2 py-1 text-white/60 transition-opacity duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70",
        hidden && "pointer-events-none opacity-0!",
      )}
      style={{ animationDelay: "900ms" }}
    >
      <span aria-hidden className="flex h-8 w-5 justify-center rounded-full border-[1.5px] border-current pt-1.5">
        <span className="scroll-cue-dot block size-1 rounded-full bg-current" />
      </span>
      <span className="text-[0.6875rem] font-medium">Scroll</span>
    </button>
  );
}

/** The banner's image credit, tucked behind an info icon: shown on hover or focus, and toggled by a tap on touch screens. */
function HeroCredit() {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="group absolute bottom-3 right-5 sm:right-8"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <button
        type="button"
        aria-label="About this image"
        aria-expanded={open}
        aria-describedby="hero-credit"
        onClick={() => setOpen((o) => !o)}
        className="grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
      >
        <Info className="size-4" aria-hidden />
      </button>
      {/* pb-2 bridges the gap to the button, so the pointer can reach the link without the tip closing */}
      <div
        className={cx(
          "absolute bottom-full right-0 w-max max-w-[min(20rem,calc(100vw-2.5rem))] pb-2 transition-opacity duration-150",
          open ? "visible opacity-100" : "invisible opacity-0 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100",
        )}
      >
        <p id="hero-credit" role="tooltip" className="rounded-xl bg-[#0a1329]/90 px-3 py-2 text-[0.75rem] leading-snug text-white/80 shadow-lg ring-1 ring-white/15 backdrop-blur">
          {HERO_PHOTO.place}. Photo by{" "}
          <Link href="/credits" className="underline decoration-white/30 underline-offset-2 hover:text-white">
            {HERO_PHOTO.author}, {HERO_PHOTO.license}
          </Link>
        </p>
      </div>
    </div>
  );
}

function PriceRule({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-rule pt-4">
      <dt className="font-semiwide font-semibold">{term}</dt>
      <dd className="mt-1.5 text-[0.9rem] text-ink-2">{children}</dd>
    </div>
  );
}

function QuoteLine({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-2">{term}</dt>
      <dd className="text-right font-[560]">{value}</dd>
    </div>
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
