import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Container, PageHeader, Panel } from "@/components/ui";

export const metadata: Metadata = { title: "About us | FLYNX" };

const PORTALS = [
  {
    title: "For passengers",
    body: "Search flights between Philippine airports and heliports, book a whole aircraft with its crew, pay, get an e-ticket and follow the flight live. Wallet, points and membership come with the account.",
  },
  {
    title: "For aircraft operators",
    body: "List aircraft and crew, see the bookings made for their aircraft, report positions in flight and track earnings.",
  },
  {
    title: "For FLYNX staff",
    body: "Manage accounts, operators, airports, aircraft, crew, bookings, payments, wallets, tiers and points, with a dashboard, reports and an audit log.",
  },
];

/** Who built which part, as split in the group's Master File. */
const TEAM: [string, string][] = [
  ["Lynx", "Airports and the API status page"],
  ["Jekk", "Users, accounts and the audit log"],
  ["Min", "Aircraft operators"],
  ["Jared", "Payments, wallets, membership tiers, points and reports"],
  ["Rence", "Crew members"],
  ["Shawn", "Live flight tracking"],
  ["Luis", "Reservations and aircraft"],
];

const STACK: [string, string][] = [
  ["Frontend", "Next.js with TypeScript, React and Tailwind CSS"],
  ["Backend", "ASP.NET Core on .NET 10 in C#, with Entity Framework Core"],
  ["Database and sign-in", "Supabase: PostgreSQL and Supabase Auth"],
];

export default function AboutPage() {
  return (
    <Container narrow>
      <PageHeader
        title="About FLYNX"
        description="FLYNX lets you charter a whole private jet, turboprop or helicopter, with its crew, between Philippine airports and city heliports. Every aircraft is flown by a verified local operator."
      />

      <div className="space-y-6">
        <section>
          <h2 className="font-semiwide text-[1.15rem] font-[620] tracking-[-0.005em]">One platform, three portals</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {PORTALS.map((p) => (
              <li key={p.title} className="glass rounded-panel p-5">
                <h3 className="font-semibold text-ink">{p.title}</h3>
                <p className="mt-2 text-sm text-ink-2">{p.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <Panel title="The team" description="EMEL Co., ICS2609 Group 3, University of Santo Tomas" flush>
          <ul className="divide-y divide-rule">
            {TEAM.map(([name, part]) => (
              <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3.5 text-sm sm:px-6">
                <span className="font-semibold text-ink">{name}</span>
                <span className="text-ink-2">{part}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="How it is built">
          <dl className="grid grid-cols-[minmax(9rem,auto)_1fr] gap-x-6 gap-y-2.5 text-sm">
            {STACK.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-3">{k}</dt>
                <dd className="text-ink-2">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <p className="text-sm text-ink-2">
          FLYNX is a class project for ICS2609, Applications Development and Emerging Technologies 2. Payments run in a sandbox, so no real
          money moves, and no real flights are booked. The photos are credited on the{" "}
          <Link href="/credits" className="text-blue hover:underline">
            photo credits
          </Link>{" "}
          page.
        </p>

        <div className="flex flex-wrap gap-2 pb-4">
          <ButtonLink icon="search" href="/search">
            Plan a charter
          </ButtonLink>
          <ButtonLink icon="plane" href="/fleet" variant="secondary">
            Browse the fleet
          </ButtonLink>
        </div>
      </div>
    </Container>
  );
}
