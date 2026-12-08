"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { api } from "@/lib/api";
import { useApi, useForm } from "@/lib/hooks";
import { aircraftStatus, categoryLabel, options } from "@/lib/labels";
import type { Aircraft, AircraftCategory, AircraftStatus, Airport, Owner, Paged } from "@/lib/types";
import { AirportSelect } from "../flight-search";
import { useToast } from "../toast";
import { Button, ButtonLink, FormError, SelectField, TextAreaField, TextField } from "../ui";

interface AircraftValues {
  ownerId: string;
  registrationNo: string;
  model: string;
  category: AircraftCategory | "";
  status: AircraftStatus;
  homeAirportId: string;
  seatCapacity: string;
  cruiseSpeedKts: string;
  rangeNm: string;
  hourlyRate: string;
  insurancePolicy: string;
  yearBuilt: string;
  imageUrl: string;
  description: string;
}

function valuesFrom(a?: Aircraft): AircraftValues {
  return {
    ownerId: a?.ownerId ?? "",
    registrationNo: a?.registrationNo ?? "",
    model: a?.model ?? "",
    category: a?.category ?? "",
    status: a?.status ?? "ACTIVE",
    homeAirportId: a?.homeAirport.id ?? "",
    seatCapacity: a ? String(a.seatCapacity) : "",
    cruiseSpeedKts: a ? String(a.cruiseSpeedKts) : "",
    rangeNm: a ? String(a.rangeNm) : "",
    hourlyRate: a ? String(a.hourlyRate) : "",
    insurancePolicy: a?.insurancePolicy ?? "",
    yearBuilt: a?.yearBuilt ? String(a.yearBuilt) : "",
    imageUrl: a?.imageUrl ?? "",
    description: a?.description ?? "",
  };
}

const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
const textOrNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** Add or edit an aircraft (FR-12). Admins also choose the operator. */
export function AircraftForm({
  aircraft,
  admin,
  basePath,
  onSaved,
}: {
  aircraft?: Aircraft;
  admin?: boolean;
  basePath: string;
  onSaved?: (a: Aircraft) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const form = useForm<AircraftValues>(valuesFrom(aircraft));
  const airports = useApi<Airport[]>("/api/airports", undefined, { auth: false });
  const owners = useApi<Paged<Owner>>(admin ? "/api/owners" : null, { pageSize: 100 });
  const v = form.values;
  const isHelicopter = v.category === "HELICOPTER";
  const homeChoices = (airports.data ?? []).filter((a) => a.isActive && (isHelicopter || a.type === "AIRPORT"));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.submit(async () => {
      const body = {
        ownerId: admin ? textOrNull(v.ownerId) : undefined,
        registrationNo: textOrNull(v.registrationNo),
        model: textOrNull(v.model),
        category: v.category || null,
        status: v.status,
        homeAirportId: v.homeAirportId || null,
        seatCapacity: numOrNull(v.seatCapacity),
        cruiseSpeedKts: numOrNull(v.cruiseSpeedKts),
        rangeNm: numOrNull(v.rangeNm),
        hourlyRate: numOrNull(v.hourlyRate),
        insurancePolicy: textOrNull(v.insurancePolicy),
        yearBuilt: numOrNull(v.yearBuilt),
        imageUrl: textOrNull(v.imageUrl),
        description: textOrNull(v.description),
      };
      if (aircraft) {
        const saved = await api.put<Aircraft>(`/api/aircraft/${aircraft.id}`, body);
        form.setValues(valuesFrom(saved));
        toast.show(`${saved.registrationNo} saved.`);
        onSaved?.(saved);
      } else {
        const created = await api.post<Aircraft>("/api/aircraft", body);
        toast.show(`${created.registrationNo} added. Assign a pilot so customers can book it.`);
        router.push(`${basePath}/${created.id}`);
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <FormError message={form.formError} />

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-semibold">Identification</legend>
        {admin && (
          <SelectField
            className="sm:col-span-2"
            label="Operator"
            placeholder="Choose the operator"
            value={v.ownerId}
            onValue={(x) => form.set("ownerId", x)}
            options={(owners.data?.items ?? []).map((o) => ({ value: o.id, label: `${o.companyName ?? o.fullName} (${o.email})` }))}
            error={form.errors.ownerId}
          />
        )}
        <TextField
          label="Tail number"
          value={v.registrationNo}
          onValue={(x) => form.set("registrationNo", x.toUpperCase())}
          error={form.errors.registrationNo}
          placeholder="RP-C8818"
          hint="As registered with CAAP."
          autoComplete="off"
        />
        <TextField label="Make and model" value={v.model} onValue={(x) => form.set("model", x)} error={form.errors.model} placeholder="Bombardier Challenger 350" />
        <SelectField
          label="Type"
          placeholder="Choose a type"
          value={v.category}
          onValue={(x) => form.set("category", x as AircraftCategory)}
          options={options(categoryLabel)}
          error={form.errors.category}
        />
        <SelectField
          label="Status"
          value={v.status}
          onValue={(x) => form.set("status", x as AircraftStatus)}
          options={options(aircraftStatus)}
          error={form.errors.status}
          hint="Only active aircraft appear in search."
        />
        <AirportSelect
          label="Home base"
          value={v.homeAirportId}
          onValue={(x) => form.set("homeAirportId", x)}
          airports={homeChoices}
          error={form.errors.homeAirportId}
          hint={isHelicopter ? "Helicopters can be based at a heliport." : "Where the aircraft is kept between charters."}
        />
        <TextField label="Year built" optional type="number" inputMode="numeric" value={v.yearBuilt} onValue={(x) => form.set("yearBuilt", x)} error={form.errors.yearBuilt} />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-3 text-base font-semibold">Performance and price</legend>
        <TextField label="Passenger seats" type="number" inputMode="numeric" min={1} max={50} value={v.seatCapacity} onValue={(x) => form.set("seatCapacity", x)} error={form.errors.seatCapacity} />
        <TextField
          label="Cruise speed (knots)"
          type="number"
          inputMode="numeric"
          value={v.cruiseSpeedKts}
          onValue={(x) => form.set("cruiseSpeedKts", x)}
          error={form.errors.cruiseSpeedKts}
        />
        <TextField label="Range (nautical miles)" type="number" inputMode="numeric" value={v.rangeNm} onValue={(x) => form.set("rangeNm", x)} error={form.errors.rangeNm} />
        <TextField
          label="Hourly rate (₱)"
          type="number"
          inputMode="decimal"
          value={v.hourlyRate}
          onValue={(x) => form.set("hourlyRate", x)}
          error={form.errors.hourlyRate}
          hint="Charged per flight hour, each leg."
        />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-semibold">Insurance and listing</legend>
        <TextField
          label="Insurance policy number"
          value={v.insurancePolicy}
          onValue={(x) => form.set("insurancePolicy", x)}
          error={form.errors.insurancePolicy}
          hint="Customers don't see this."
          autoComplete="off"
        />
        <TextField
          label="Photo URL"
          optional
          type="url"
          value={v.imageUrl}
          onValue={(x) => form.set("imageUrl", x)}
          error={form.errors.imageUrl}
          placeholder="https://"
        />
        <TextAreaField
          className="sm:col-span-2"
          label="Description for customers"
          optional
          rows={3}
          maxLength={1000}
          value={v.description}
          onValue={(x) => form.set("description", x)}
          error={form.errors.description}
          placeholder="Cabin layout, luggage space, what it's best for."
        />
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-5">
        <Button icon="check" type="submit" loading={form.submitting}>
          {aircraft ? "Save changes" : "Add aircraft"}
        </Button>
        <ButtonLink icon="arrow-left" href={basePath} variant="ghost">
          {aircraft ? "Back to aircraft" : "Cancel"}
        </ButtonLink>
      </div>
    </form>
  );
}
