"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useApi } from "@/lib/hooks";
import type { Airport } from "@/lib/types";
import { Wordmark } from "../brand";
import { ChartMap, airportPoint } from "../chart-map";

const PH_FRAME: [number, number][] = [
  [117.2, 5.2],
  [126.6, 20.4],
];

/**
 * Sign-in and sign-up screens for the operator and staff portals: the form on the left,
 * the FLYNX network on a chart on the right.
 */
export function PortalAuthLayout({ suffix, children, aside }: { suffix: string; children: ReactNode; aside: ReactNode }) {
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex min-h-dvh flex-col px-6 py-6 sm:px-10">
        <Wordmark href="/" suffix={suffix} />
        <main id="main" className="flex flex-1 items-center">
          <div className="w-full max-w-[26rem] py-12">{children}</div>
        </main>
        <p className="text-[0.75rem] text-ink-3">
          Booking a flight?{" "}
          <Link href="/login" className="font-bold text-blue hover:underline">
            Customer sign-in
          </Link>
        </p>
      </div>
      <div className="relative hidden overflow-hidden border-l border-rule bg-sea lg:block">
        <ChartMap
          airports={(airports.data ?? []).filter((a) => a.isActive).map((a) => airportPoint(a))}
          fit={PH_FRAME}
          width={900}
          height={1100}
          preserveAspectRatio="xMidYMid slice"
          graticuleLabels={false}
          className="absolute inset-0 h-full w-full"
          label="Chart of the Philippines with every airport and heliport on FLYNX"
        />
        <div className="absolute inset-x-8 bottom-8 max-w-md rounded-panel border border-rule bg-surface/95 px-6 py-5 backdrop-blur">{aside}</div>
      </div>
    </div>
  );
}
