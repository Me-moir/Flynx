"use client";

import type { UserProfile } from "@/lib/types";
import { TextAreaField, TextField } from "./ui";

export interface ProfileValues {
  firstName: string;
  middleName: string;
  lastName: string;
  birthday: string;
  phoneNo: string;
  address: string;
  licenseCert: string;
  companyName: string;
}

export const emptyProfile: ProfileValues = {
  firstName: "",
  middleName: "",
  lastName: "",
  birthday: "",
  phoneNo: "",
  address: "",
  licenseCert: "",
  companyName: "",
};

export function profileFromUser(p: UserProfile): ProfileValues {
  return {
    firstName: p.firstName,
    middleName: p.middleName ?? "",
    lastName: p.lastName,
    birthday: p.birthday ?? "",
    phoneNo: p.phoneNo ?? "",
    address: p.address ?? "",
    licenseCert: p.owner?.licenseCert ?? "",
    companyName: p.owner?.companyName ?? "",
  };
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** Request body for register/customer, register/owner and PUT /api/account/profile. */
export function profileBody(v: ProfileValues, owner: boolean) {
  return {
    firstName: orNull(v.firstName),
    middleName: orNull(v.middleName),
    lastName: orNull(v.lastName),
    birthday: orNull(v.birthday),
    phoneNo: orNull(v.phoneNo),
    address: orNull(v.address),
    ...(owner ? { licenseCert: orNull(v.licenseCert), companyName: orNull(v.companyName) } : {}),
  };
}

export function ProfileFields({
  values,
  set,
  errors,
  owner,
}: {
  values: ProfileValues;
  set: <K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) => void;
  errors: Record<string, string>;
  owner?: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="First name" autoComplete="given-name" value={values.firstName} onValue={(v) => set("firstName", v)} error={errors.firstName} />
      <TextField label="Middle name" optional autoComplete="additional-name" value={values.middleName} onValue={(v) => set("middleName", v)} error={errors.middleName} />
      <TextField label="Last name" autoComplete="family-name" value={values.lastName} onValue={(v) => set("lastName", v)} error={errors.lastName} />
      <TextField
        label="Birthday"
        type="date"
        autoComplete="bday"
        value={values.birthday}
        onValue={(v) => set("birthday", v)}
        error={errors.birthday}
        hint="You must be 18 or older."
      />
      <TextField
        label="Mobile or phone number"
        optional={!owner}
        type="tel"
        autoComplete="tel"
        value={values.phoneNo}
        onValue={(v) => set("phoneNo", v)}
        error={errors.phoneNo}
        placeholder="+63 917 123 4567"
      />
      <TextAreaField
        label={owner ? "Business or home address" : "Address"}
        optional={!owner}
        autoComplete="street-address"
        rows={2}
        className="sm:col-span-2"
        value={values.address}
        onValue={(v) => set("address", v)}
        error={errors.address}
      />
      {owner && (
        <>
          <TextField
            label="Operator licence or certificate number"
            value={values.licenseCert}
            onValue={(v) => set("licenseCert", v)}
            error={errors.licenseCert}
            hint="Your CAAP Air Operator Certificate or equivalent. FLYNX checks it before your aircraft can be booked."
          />
          <TextField label="Company name" optional autoComplete="organization" value={values.companyName} onValue={(v) => set("companyName", v)} error={errors.companyName} />
        </>
      )}
    </div>
  );
}
