"use client";

import { ArrowLeftRight, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { defaultDeparture } from "@/lib/format";
import type { Airport, AirportSummary } from "@/lib/types";
import { Button, CheckboxField, FieldShell, TextField, cx } from "./ui";

export interface SearchValues {
  from: string;
  to: string;
  trip: "ONE_WAY" | "ROUND_TRIP";
  depart: string;
  ret: string;
  pax: string;
  insured: boolean;
  cat: string;
}

export function readSearchParams(params: URLSearchParams): SearchValues {
  return {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    trip: params.get("trip") === "ROUND_TRIP" ? "ROUND_TRIP" : "ONE_WAY",
    depart: params.get("depart") ?? defaultDeparture(),
    ret: params.get("return") ?? "",
    pax: params.get("pax") ?? "2",
    insured: params.get("insured") === "true",
    cat: params.get("cat") ?? "",
  };
}

export function toSearchParams(v: SearchValues): URLSearchParams {
  const p = new URLSearchParams();
  if (v.from) p.set("from", v.from);
  if (v.to) p.set("to", v.to);
  p.set("trip", v.trip);
  if (v.depart) p.set("depart", v.depart);
  if (v.trip === "ROUND_TRIP" && v.ret) p.set("return", v.ret);
  if (v.pax) p.set("pax", v.pax);
  if (v.insured) p.set("insured", "true");
  if (v.cat) p.set("cat", v.cat);
  return p;
}

export const shortCity = (city: string) => city.split(",")[0];

/** Airport picker grouped like a departures board: airports first, then city heliports. */
export function AirportSelect({
  label,
  value,
  onValue,
  airports,
  error,
  placeholder = "Choose",
  hint,
}: {
  label: string;
  value: string;
  onValue: (v: string) => void;
  airports: AirportSummary[];
  error?: string;
  placeholder?: string;
  hint?: string;
}) {
  const byCity = (a: AirportSummary, b: AirportSummary) => a.city.localeCompare(b.city);
  const fields = airports.filter((a) => a.type === "AIRPORT").sort(byCity);
  const pads = airports.filter((a) => a.type === "HELIPORT").sort(byCity);
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(
            "h-10 w-full appearance-none rounded-[var(--radius-control)] border bg-surface bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pl-3 pr-9 text-[0.9375rem] hover:border-ink-3 focus:outline-none focus:ring-2",
            invalid ? "border-danger focus:ring-danger/20" : "border-rule-strong focus:border-blue focus:ring-blue/25",
            !value && "text-ink-3",
          )}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235f7089' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
          }}
        >
          <option value="">{placeholder}</option>
          <optgroup label="Airports">
            {fields.map((a) => (
              <option key={a.id} value={a.id} className="text-ink">
                {a.code}
                {" "}
                {shortCity(a.city)}
              </option>
            ))}
          </optgroup>
          {pads.length > 0 && (
            <optgroup label="Heliports (helicopters only)">
              {pads.map((a) => (
                <option key={a.id} value={a.id} className="text-ink">
                  {a.code}
                  {" "}
                  {a.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      )}
    </FieldShell>
  );
}

export function TripTypeToggle({ value, onValue }: { value: SearchValues["trip"]; onValue: (v: SearchValues["trip"]) => void }) {
  const items: { value: SearchValues["trip"]; label: string }[] = [
    { value: "ONE_WAY", label: "One way" },
    { value: "ROUND_TRIP", label: "Round trip" },
  ];
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[0.8125rem] font-bold">Trip</legend>
      <div className="inline-flex h-10 rounded-[var(--radius-control)] border border-rule-strong bg-surface p-0.5">
        {items.map((item) => (
          <label
            key={item.value}
            className={cx(
              "flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-[4px] px-3 text-sm font-bold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue",
              value === item.value ? "bg-ink text-white" : "text-ink-2 hover:text-ink",
            )}
          >
            <input type="radio" name="trip" value={item.value} checked={value === item.value} onChange={() => onValue(item.value)} className="sr-only" />
            {item.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The flight search form ("where, when, how many"), used on the home page and above search results.
 */
export function FlightSearchForm({
  airports,
  initial,
  errors = {},
  onSearch,
  layout = "stacked",
  busy,
}: {
  airports: (Airport | AirportSummary)[];
  initial: SearchValues;
  errors?: Record<string, string>;
  onSearch: (values: SearchValues) => void;
  layout?: "stacked" | "bar";
  busy?: boolean;
}) {
  const [v, setV] = useState<SearchValues>(initial);
  const set = <K extends keyof SearchValues>(key: K, value: SearchValues[K]) => setV((prev) => ({ ...prev, [key]: value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(v);
  };

  const swap = () => setV((prev) => ({ ...prev, from: prev.to, to: prev.from }));

  return (
    <form onSubmit={submit} noValidate className={cx("grid gap-4", layout === "bar" ? "md:grid-cols-6 md:items-start" : "sm:grid-cols-2")}>
      <div className={cx(layout === "bar" ? "md:col-span-2" : "sm:col-span-2", "grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start")}>
        <AirportSelect label="From" value={v.from} onValue={(x) => set("from", x)} airports={airports} error={errors.originAirportId} placeholder="Departure airport" />
        <button
          type="button"
          onClick={swap}
          className="self-center justify-self-start rounded-full border border-rule-strong bg-surface p-2 text-ink-2 hover:border-ink-3 hover:text-ink sm:mt-7"
          aria-label="Swap departure and destination"
          title="Swap"
        >
          <ArrowLeftRight className="size-3.5" aria-hidden />
        </button>
        <AirportSelect label="To" value={v.to} onValue={(x) => set("to", x)} airports={airports} error={errors.destAirportId} placeholder="Destination" />
      </div>
      <div className={cx(layout === "bar" ? "md:col-span-2" : "sm:col-span-2", "grid gap-3 sm:grid-cols-[auto_1fr]")}>
        <TripTypeToggle value={v.trip} onValue={(x) => set("trip", x)} />
        <TextField
          label="Departure (Philippine time)"
          type="datetime-local"
          value={v.depart}
          onValue={(x) => set("depart", x)}
          error={errors.departAt}
        />
      </div>
      {v.trip === "ROUND_TRIP" && (
        <TextField
          className={layout === "bar" ? "md:col-span-2" : ""}
          label="Return (Philippine time)"
          type="datetime-local"
          value={v.ret}
          onValue={(x) => set("ret", x)}
          error={errors.returnAt}
        />
      )}
      <TextField
        label="Passengers"
        type="number"
        inputMode="numeric"
        min={1}
        max={50}
        value={v.pax}
        onValue={(x) => set("pax", x)}
        error={errors.paxCount}
        className={layout === "bar" ? "md:col-span-1" : ""}
      />
      <div className={cx("flex flex-col justify-end gap-3", layout === "bar" ? "md:col-span-1 md:pt-6" : "sm:col-span-2 sm:flex-row sm:items-center sm:justify-between")}>
        {layout === "stacked" && (
          <CheckboxField
            label="Add trip insurance"
            description="₱1,500 per passenger, per flight leg"
            checked={v.insured}
            onChange={(c) => set("insured", c)}
          />
        )}
        <Button type="submit" size="lg" loading={busy} className={layout === "bar" ? "w-full" : "sm:min-w-48"}>
          <Search className="size-4" aria-hidden />
          Find aircraft
        </Button>
      </div>
    </form>
  );
}
