import type {
  AircraftCategory,
  AircraftStatus,
  AirportType,
  CrewRole,
  FlightStatus,
  PaymentMethod,
  PaymentPurpose,
  PaymentStatus,
  ReservationStatus,
  RewardType,
  TripType,
  UserRole,
  VerificationStatus,
  WalletTransactionType,
} from "./types";

export type Tone = "ok" | "warn" | "danger" | "info" | "neutral" | "accent";

interface Label {
  label: string;
  tone: Tone;
}

export const reservationStatus: Record<ReservationStatus, Label> = {
  PENDING: { label: "Awaiting payment", tone: "warn" },
  CONFIRMED: { label: "Confirmed", tone: "ok" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  COMPLETED: { label: "Flown", tone: "neutral" },
};

export const paymentStatus: Record<PaymentStatus, Label> = {
  PENDING: { label: "Pending", tone: "warn" },
  PAID: { label: "Paid", tone: "ok" },
  FAILED: { label: "Failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "info" },
};

export const flightStatus: Record<FlightStatus, Label> = {
  SCHEDULED: { label: "Scheduled", tone: "neutral" },
  IN_FLIGHT: { label: "In flight", tone: "accent" },
  LANDED: { label: "Landed", tone: "ok" },
  DELAYED: { label: "Delayed", tone: "warn" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

export const verificationStatus: Record<VerificationStatus, Label> = {
  PENDING: { label: "Awaiting verification", tone: "warn" },
  VERIFIED: { label: "Verified", tone: "ok" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
};

export const aircraftStatus: Record<AircraftStatus, Label> = {
  ACTIVE: { label: "Active", tone: "ok" },
  MAINTENANCE: { label: "In maintenance", tone: "warn" },
  INACTIVE: { label: "Inactive", tone: "neutral" },
};

export const categoryLabel: Record<AircraftCategory, string> = {
  JET: "Jet",
  HELICOPTER: "Helicopter",
  TURBOPROP: "Turboprop",
  PISTON: "Piston",
};

export const categoryPlural: Record<AircraftCategory, string> = {
  JET: "Jets",
  HELICOPTER: "Helicopters",
  TURBOPROP: "Turboprops",
  PISTON: "Piston aircraft",
};

export const airportType: Record<AirportType, string> = {
  AIRPORT: "Airport",
  HELIPORT: "Heliport",
};

export const crewRole: Record<CrewRole, string> = {
  PILOT: "Pilot",
  CO_PILOT: "Co-pilot",
  CABIN_CREW: "Cabin crew",
  ENGINEER: "Flight engineer",
};

export const tripType: Record<TripType, string> = {
  ONE_WAY: "One way",
  ROUND_TRIP: "Round trip",
};

export const paymentMethod: Record<PaymentMethod, string> = {
  CARD: "Card",
  EWALLET: "E-wallet",
  BANK_TRANSFER: "Bank transfer",
  CRYPTO: "Crypto",
  WALLET: "FLYNX wallet",
};

export const paymentPurpose: Record<PaymentPurpose, string> = {
  RESERVATION: "Flight booking",
  WALLET_TOPUP: "Wallet top-up",
  SUBSCRIPTION: "Membership",
};

export const walletTxType: Record<WalletTransactionType, string> = {
  TOPUP: "Top-up",
  PAYMENT: "Payment",
  REFUND: "Refund",
  SUBSCRIPTION: "Membership",
  REWARD: "Points redeemed",
  ADJUSTMENT: "Adjustment",
};

export const rewardType: Record<RewardType, Label> = {
  EARNED: { label: "Earned", tone: "ok" },
  REDEEMED: { label: "Redeemed", tone: "info" },
  BONUS: { label: "Bonus", tone: "accent" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  ADJUSTMENT: { label: "Adjustment", tone: "warn" },
};

export const userRole: Record<UserRole, string> = {
  CUSTOMER: "Customer",
  OWNER: "Aircraft owner",
  ADMIN: "Administrator",
};

export function options<T extends string>(map: Record<T, string | Label>): { value: T; label: string }[] {
  return (Object.keys(map) as T[]).map((value) => {
    const entry = map[value];
    return { value, label: typeof entry === "string" ? entry : entry.label };
  });
}
