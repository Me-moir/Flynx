"use client";

import { ArrowLeftRight, Check, ChevronDown, Search } from "lucide-react";
import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { defaultDeparture } from "@/lib/format";
import type { Airport, AirportSummary } from "@/lib/types";
import { Button, CheckboxField, FieldShell, Segmented, Stepper, TextField, controlClass, controlState, cx } from "./ui";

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

const byCity = (a: AirportSummary, b: AirportSummary) => a.city.localeCompare(b.city);

function matches(a: AirportSummary, q: string) {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  return a.code.toLowerCase().startsWith(s) || a.city.toLowerCase().includes(s) || a.name.toLowerCase().includes(s);
}

/**
 * Airport picker: type a code, city or airport name, or browse airports first and then city heliports.
 * Built as an ARIA combobox so it works with a keyboard and screen readers.
 */
export function AirportSelect({
  label,
  value,
  onValue,
  airports,
  error,
  placeholder = "Choose",
  hint,
  className,
}: {
  label: string;
  value: string;
  onValue: (v: string) => void;
  airports: AirportSummary[];
  error?: string;
  placeholder?: string;
  hint?: string;
  className?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selected = airports.find((a) => a.id === value);

  const { options, firstPad } = useMemo(() => {
    const fields = airports.filter((a) => a.type === "AIRPORT" && matches(a, query)).sort(byCity);
    const pads = airports.filter((a) => a.type === "HELIPORT" && matches(a, query)).sort(byCity);
    return { options: [...fields, ...pads], firstPad: pads.length ? fields.length : -1 };
  }, [airports, query]);

  const show = (o: boolean) => {
    setOpen(o);
    if (o) {
      const i = options.findIndex((a) => a.id === value);
      setCursor(i >= 0 ? i : 0);
    } else setQuery("");
  };

  const choose = (a: AirportSummary) => {
    onValue(a.id);
    setOpen(false);
    setQuery("");
  };

  const move = (to: number) => {
    const next = Math.max(0, Math.min(options.length - 1, to));
    setCursor(next);
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) show(true);
      else move(cursor + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open) move(cursor - 1);
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      move(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      move(options.length - 1);
    } else if (e.key === "Enter") {
      if (open && options[cursor]) {
        e.preventDefault();
        choose(options[cursor]);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        show(false);
      }
    } else if (e.key === "Tab" && open) {
      show(false);
    }
  };

  return (
    <FieldShell label={label} error={error} hint={hint} className={className}>
      {({ id, describedBy, invalid }) => (
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) show(false);
          }}
        >
          <div className={cx(controlClass, controlState(invalid), "flex h-11 w-full items-center gap-2.5 pl-3.5 pr-2.5 focus-within:ring-4", invalid ? "focus-within:ring-danger/15" : "focus-within:border-blue/70 focus-within:ring-blue/15")}>
            {selected && !open && <span className="code shrink-0 text-[0.95rem] text-ink">{selected.code}</span>}
            <input
              ref={inputRef}
              id={id}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && options[cursor] ? `${listId}-${options[cursor].id}` : undefined}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              autoComplete="off"
              spellCheck={false}
              placeholder={selected ? undefined : placeholder}
              value={open ? query : selected ? (selected.type === "HELIPORT" ? selected.name : shortCity(selected.city)) : ""}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
                if (!open) setOpen(true);
              }}
              onClick={() => !open && show(true)}
              onKeyDown={onKey}
              className="w-full min-w-0 truncate bg-transparent text-[0.9375rem] placeholder:text-ink-3/80 focus:outline-none"
            />
            <ChevronDown className={cx("size-4 shrink-0 text-ink-3 transition-transform duration-200", open && "rotate-180")} aria-hidden />
          </div>
          {open && (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              className="glass-raised pop-in absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-80 min-w-68 overflow-y-auto overscroll-contain rounded-[18px] p-1.5"
            >
              {options.length === 0 && <li className="px-3 py-3 text-sm text-ink-3">No airport or heliport matches “{query}”.</li>}
              {options.map((a, i) => (
                <li key={a.id} role="presentation">
                  {i === 0 && firstPad !== 0 && <p className="px-3 pb-1 pt-2 text-[0.75rem] font-[560] text-ink-3">Airports</p>}
                  {i === firstPad && <p className="mt-1 border-t border-rule px-3 pb-1 pt-2.5 text-[0.75rem] font-[560] text-ink-3">Heliports, helicopters only</p>}
                  <div
                    id={`${listId}-${a.id}`}
                    role="option"
                    aria-selected={a.id === value}
                    data-index={i}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(a)}
                    onMouseMove={() => cursor !== i && setCursor(i)}
                    className={cx("flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2", i === cursor && "bg-ink/[0.07]")}
                  >
                    <span className="code w-11 shrink-0 text-[0.9rem]">{a.code}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.9rem] text-ink">{a.type === "HELIPORT" ? a.name : shortCity(a.city)}</span>
                      <span className="block truncate text-[0.78rem] text-ink-3">{a.type === "HELIPORT" ? a.city : a.name}</span>
                    </span>
                    {a.id === value && <Check className="size-4 shrink-0 text-blue" aria-hidden />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </FieldShell>
  );
}

export function TripTypeToggle({ value, onValue, onArt }: { value: SearchValues["trip"]; onValue: (v: SearchValues["trip"]) => void; onArt?: boolean }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className={cx("mb-1.5 text-[0.8125rem] font-medium", onArt ? "text-white/75" : "text-ink-2")}>Trip</legend>
      <Segmented
        label="Trip"
        value={value}
        onChange={onValue}
        onArt={onArt}
        options={[
          { value: "ONE_WAY", label: "One way" },
          { value: "ROUND_TRIP", label: "Round trip" },
        ]}
      />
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
  const bar = layout === "bar";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(v);
  };

  const swap = () => setV((prev) => ({ ...prev, from: prev.to, to: prev.from }));

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <div className={cx("grid gap-4", bar ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)]" : "")}>
        <div className="relative grid gap-3 sm:grid-cols-2">
          <AirportSelect label="From" value={v.from} onValue={(x) => set("from", x)} airports={airports} error={errors.originAirportId} placeholder="Departure airport" />
          <AirportSelect label="To" value={v.to} onValue={(x) => set("to", x)} airports={airports} error={errors.destAirportId} placeholder="Destination" />
          <button
            type="button"
            onClick={swap}
            className="glass-raised absolute left-1/2 top-[2.05rem] z-10 hidden size-8 -translate-x-1/2 place-items-center rounded-full text-ink-2 transition-[color,transform] duration-300 hover:rotate-180 hover:text-ink sm:grid"
            aria-label="Swap departure and destination"
            title="Swap"
          >
            <ArrowLeftRight className="size-3.5" aria-hidden />
          </button>
        </div>
        <div className={cx("grid gap-3", v.trip === "ROUND_TRIP" ? "sm:grid-cols-[auto_1fr_1fr]" : "sm:grid-cols-[auto_1fr]")}>
          <TripTypeToggle value={v.trip} onValue={(x) => set("trip", x)} />
          <TextField label="Departure (Philippine time)" type="datetime-local" value={v.depart} onValue={(x) => set("depart", x)} error={errors.departAt} />
          {v.trip === "ROUND_TRIP" && (
            <TextField className="pop-in" label="Return (Philippine time)" type="datetime-local" value={v.ret} onValue={(x) => set("ret", x)} error={errors.returnAt} />
          )}
        </div>
      </div>
      <div className={cx("grid items-end gap-4", bar ? "sm:grid-cols-[11rem_1fr_auto]" : "sm:grid-cols-[11rem_1fr]")}>
        <Stepper label="Passengers" value={v.pax} onValue={(x) => set("pax", x)} min={1} max={50} error={errors.paxCount} />
        <div className={cx("flex flex-col gap-4 sm:flex-row sm:items-center", bar ? "sm:pb-2.5" : "sm:justify-between sm:pb-0.5")}>
          <CheckboxField label="Add trip insurance" description="₱1,500 per passenger, per flight leg" checked={v.insured} onChange={(c) => set("insured", c)} />
          {!bar && (
            <Button type="submit" size="lg" loading={busy} className="sm:min-w-44">
              <Search className="size-4" aria-hidden />
              Find aircraft
            </Button>
          )}
        </div>
        {bar && (
          <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto sm:min-w-44">
            <Search className="size-4" aria-hidden />
            Find aircraft
          </Button>
        )}
      </div>
    </form>
  );
}
