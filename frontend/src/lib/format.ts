// Formatting for the Philippines: money in pesos, times in Philippine time (UTC+8, no daylight saving).

export const PH_TZ = "Asia/Manila";

const pesoWhole = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
const pesoCents = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2 });
const number = new Intl.NumberFormat("en-PH");

/** ₱66,500 for whole amounts, ₱1,234.50 when there are centavos. */
export function peso(value: number | null | undefined, options?: { cents?: boolean }): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const hasCents = Math.round(value * 100) % 100 !== 0;
  return options?.cents || hasCents ? pesoCents.format(value) : pesoWhole.format(value);
}

/** Signed peso amount for ledgers: +₱500, −₱1,200. */
export function signedPeso(value: number): string {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${peso(Math.abs(value))}`;
}

export function num(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : number.format(value);
}

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

const dateTimeFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: PH_TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateFmt = new Intl.DateTimeFormat("en-PH", { timeZone: PH_TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("en-PH", { timeZone: PH_TZ, day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("en-PH", { timeZone: PH_TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const plainDateFmt = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

/** "Tue, 8 Dec 2026, 16:00" in Philippine time. */
export function dateTime(value: string | Date | null | undefined): string {
  return value ? dateTimeFmt.format(toDate(value)) : "—";
}
/** "Tue, 8 Dec 2026" in Philippine time. */
export function date(value: string | Date | null | undefined): string {
  return value ? dateFmt.format(toDate(value)) : "—";
}
/** "8 Dec" in Philippine time. */
export function shortDate(value: string | Date | null | undefined): string {
  return value ? shortDateFmt.format(toDate(value)) : "—";
}
/** "16:00" (24-hour clock, as used in aviation) in Philippine time. */
export function time(value: string | Date | null | undefined): string {
  return value ? timeFmt.format(toDate(value)) : "—";
}
/** A calendar date with no time (birthdays, licence expiry): "8 Dec 2026". */
export function plainDate(value: string | null | undefined): string {
  return value ? plainDateFmt.format(new Date(`${value}T00:00:00Z`)) : "—";
}

/** 95 → "1h 35m". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** How far away a time is, in words: "in 3 days", "in 5 hours", "in 20 minutes", "now". */
export function fromNow(value: string | Date, now = Date.now()): string {
  const ms = toDate(value).getTime() - now;
  if (ms <= 60_000) return "now";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(hours / 24);
  return `in ${days} days`;
}

/** Time remaining as "29:41" or "1:02:05". */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

const PH_OFFSET_MS = 8 * 60 * 60 * 1000;

/** UTC ISO → value for <input type="datetime-local"> in Philippine time ("2026-12-08T16:00"). */
export function toPhInput(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = new Date(toDate(value).getTime() + PH_OFFSET_MS);
  return d.toISOString().slice(0, 16);
}

/** <input type="datetime-local"> value, read as Philippine time → ISO with offset ("2026-12-08T16:00:00+08:00"). */
export function fromPhInput(value: string): string | undefined {
  if (!value) return undefined;
  return `${value.length === 16 ? `${value}:00` : value}+08:00`;
}

/** Today's date in the Philippines as YYYY-MM-DD. */
export function todayPh(): string {
  return new Date(Date.now() + PH_OFFSET_MS).toISOString().slice(0, 10);
}

/** A sensible default departure: tomorrow at 09:00 Philippine time. */
export function defaultDeparture(): string {
  const tomorrow = new Date(Date.now() + PH_OFFSET_MS + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return `${tomorrow}T09:00`;
}

export function km(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : `${number.format(Math.round(value))} km`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
