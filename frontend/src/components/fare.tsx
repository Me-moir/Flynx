import { peso } from "@/lib/format";
import type { FareQuote, Reservation } from "@/lib/types";
import { cx } from "./ui";

interface FareLines {
  baseFare: number;
  baseDetail?: string;
  insuranceFee: number;
  insuranceDetail?: string;
  discountPercent: number;
  discountAmount: number;
  tierName?: string | null;
  pointsRedeemed: number;
  pointsDiscount: number;
  total: number;
}

export function fareFromQuote(q: FareQuote, pax: number): FareLines {
  return {
    baseFare: q.baseFare,
    baseDetail: `${q.billableHoursPerLeg} h${q.legs > 1 ? ` × ${q.legs} legs` : ""} at ${peso(q.hourlyRate)}/h`,
    insuranceFee: q.insuranceFee,
    insuranceDetail: `${pax} × ${peso(q.insurancePerPassenger)}${q.legs > 1 ? ` × ${q.legs} legs` : ""}`,
    discountPercent: q.discountPercent,
    discountAmount: q.discountAmount,
    tierName: q.tierName,
    pointsRedeemed: q.pointsRedeemed,
    pointsDiscount: q.pointsDiscount,
    total: q.total,
  };
}

export function fareFromReservation(r: Reservation): FareLines {
  return {
    baseFare: r.baseFare,
    insuranceFee: r.insuranceFee,
    insuranceDetail: r.insured ? `${r.paxCount} passengers` : undefined,
    discountPercent: r.discountPercent,
    discountAmount: r.discountAmount,
    pointsRedeemed: r.pointsRedeemed,
    pointsDiscount: r.pointsDiscount,
    total: r.totalAmount,
  };
}

/** The fare, line by line, so the customer can see exactly how the total is made up. */
export function FareBreakdown({ fare, className, totalLabel = "Total" }: { fare: FareLines; className?: string; totalLabel?: string }) {
  const rows: { label: string; detail?: string; value: number; minus?: boolean }[] = [
    { label: "Base fare", detail: fare.baseDetail, value: fare.baseFare },
  ];
  if (fare.insuranceFee > 0) rows.push({ label: "Trip insurance", detail: fare.insuranceDetail, value: fare.insuranceFee });
  if (fare.discountAmount > 0)
    rows.push({ label: `${fare.tierName ? `${fare.tierName} member` : "Member"} discount`, detail: `${fare.discountPercent}% of the base fare`, value: fare.discountAmount, minus: true });
  if (fare.pointsDiscount > 0)
    rows.push({ label: "Points used", detail: `${fare.pointsRedeemed.toLocaleString("en-PH")} points`, value: fare.pointsDiscount, minus: true });

  return (
    <dl className={cx("text-sm", className)}>
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-rule/70 py-2">
          <dt>
            {r.label}
            {r.detail && <span className="block text-[0.75rem] text-ink-3">{r.detail}</span>}
          </dt>
          <dd className={cx("tnum whitespace-nowrap", r.minus && "text-ok")}>
            {r.minus ? "−" : ""}
            {peso(r.value)}
          </dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 pt-3">
        <dt className="font-bold">{totalLabel}</dt>
        <dd className="font-semiwide text-[1.5rem] font-bold leading-none tnum">{peso(fare.total)}</dd>
      </div>
    </dl>
  );
}
