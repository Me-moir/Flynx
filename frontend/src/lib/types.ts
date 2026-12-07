// TypeScript mirrors of the ASP.NET Core DTOs (backend/Flynx.Api/Dtos).
// Enums travel as UPPER_SNAKE_CASE strings; dates travel as ISO-8601 strings in UTC.

export type UserRole = "CUSTOMER" | "OWNER" | "ADMIN";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
export type AirportType = "AIRPORT" | "HELIPORT";
export type AircraftCategory = "JET" | "HELICOPTER" | "TURBOPROP" | "PISTON";
export type AircraftStatus = "ACTIVE" | "MAINTENANCE" | "INACTIVE";
export type CrewRole = "PILOT" | "CO_PILOT" | "CABIN_CREW" | "ENGINEER";
export type TripType = "ONE_WAY" | "ROUND_TRIP";
export type ReservationStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";
export type PaymentPurpose = "RESERVATION" | "WALLET_TOPUP" | "SUBSCRIPTION";
export type PaymentMethod = "CARD" | "EWALLET" | "BANK_TRANSFER" | "CRYPTO" | "WALLET";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type FlightStatus = "SCHEDULED" | "IN_FLIGHT" | "LANDED" | "DELAYED" | "CANCELLED";
export type WalletTransactionType = "TOPUP" | "PAYMENT" | "REFUND" | "SUBSCRIPTION" | "REWARD" | "ADJUSTMENT";
export type RewardType = "EARNED" | "REDEEMED" | "BONUS" | "EXPIRED" | "ADJUSTMENT";

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

// ---------------- Shared summaries ----------------
export interface AirportSummary {
  id: string;
  code: string;
  name: string;
  city: string;
  country: string;
  type: AirportType;
  latitude: number;
  longitude: number;
}
export interface Airport extends AirportSummary {
  isActive: boolean;
  basedAircraftCount: number;
  createdAt: string;
}
export interface AircraftSummary {
  id: string;
  model: string;
  registrationNo: string;
  category: AircraftCategory;
  seatCapacity: number;
  imageUrl?: string | null;
  ownerId: string;
  operatorName: string;
}
export interface UserSummary {
  id: string;
  fullName: string;
  email: string;
  phoneNo?: string | null;
}
export interface TierSummary {
  id: string;
  name: string;
  monthlyFee: number;
  discountPercent: number;
  pointsMultiplier: number;
}

// ---------------- Account ----------------
export interface OwnerProfile {
  id: string;
  licenseCert: string;
  companyName?: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  verificationNotes?: string | null;
}
export interface UserProfile {
  id: string;
  role: UserRole;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  email: string;
  birthday?: string | null;
  address?: string | null;
  phoneNo?: string | null;
  isActive: boolean;
  createdAt: string;
  subscriptionTier?: TierSummary | null;
  subscriptionExpiresAt?: string | null;
  owner?: OwnerProfile | null;
}
export interface MeResponse {
  authUserId: string;
  email?: string | null;
  status: "ok" | "no_profile" | "inactive";
  profile?: UserProfile | null;
}

// ---------------- Users & owners (admin) ----------------
export interface UserListItem {
  id: string;
  role: UserRole;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  email: string;
  birthday?: string | null;
  address?: string | null;
  phoneNo?: string | null;
  isActive: boolean;
  isLinked: boolean;
  subscriptionTierId?: string | null;
  tierName?: string | null;
  subscriptionExpiresAt?: string | null;
  walletBalance?: number | null;
  reservationCount: number;
  createdAt: string;
  lastLoginAt?: string | null;
}
export interface Owner {
  id: string;
  userId: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  email: string;
  birthday?: string | null;
  address?: string | null;
  phoneNo?: string | null;
  licenseCert: string;
  companyName?: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  verificationNotes?: string | null;
  isActive: boolean;
  isLinked: boolean;
  aircraftCount: number;
  createdAt: string;
}
export interface MonthValue {
  month: string;
  value: number;
  count: number;
}
export interface OwnerDashboard {
  owner: OwnerProfile;
  aircraftCount: number;
  bookableAircraft: number;
  upcomingFlights: number;
  completedFlights: number;
  grossEarnings: number;
  platformCommission: number;
  netEarnings: number;
  commissionPercent: number;
  earningsByMonth: MonthValue[];
  upcoming: Reservation[];
  alerts: string[];
}

// ---------------- Aircraft & crew ----------------
export interface Aircraft {
  id: string;
  ownerId: string;
  operatorName: string;
  ownerVerification: VerificationStatus;
  homeAirport: AirportSummary;
  registrationNo: string;
  model: string;
  category: AircraftCategory;
  seatCapacity: number;
  cruiseSpeedKts: number;
  rangeNm: number;
  hourlyRate: number;
  insurancePolicy?: string | null;
  yearBuilt?: number | null;
  imageUrl?: string | null;
  description?: string | null;
  status: AircraftStatus;
  crewCount: number;
  pilotCount: number;
  isBookable: boolean;
  bookabilityIssues: string[];
  createdAt: string;
}
export interface CrewPublic {
  name: string;
  role: CrewRole;
}
export interface BlockedWindow {
  from: string;
  to: string;
}
export interface AircraftDetail extends Aircraft {
  crew: CrewPublic[];
  blockedWindows: BlockedWindow[];
  completedFlights: number;
}
export interface AircraftSearchResult {
  aircraft: Aircraft;
  quote?: FareQuote | null;
  baseDistanceKm?: number | null;
}
export interface AircraftSearchResponse {
  results: AircraftSearchResult[];
  unavailableCount: number;
  routeDistanceKm?: number | null;
  notes: string[];
}
export interface CrewMember {
  id: string;
  aircraftId: string;
  aircraftModel: string;
  aircraftRegistration: string;
  name: string;
  role: CrewRole;
  licenseNo?: string | null;
  licenseExpiry?: string | null;
  licenseValid: boolean;
  phoneNo?: string | null;
  isActive: boolean;
  createdAt: string;
}

// ---------------- Reservations ----------------
export interface FareQuote {
  aircraftId: string;
  distanceKm: number;
  flightMinutes: number;
  billableHoursPerLeg: number;
  legs: number;
  hourlyRate: number;
  baseFare: number;
  insurancePerPassenger: number;
  insuranceFee: number;
  discountPercent: number;
  discountAmount: number;
  tierName?: string | null;
  pointsRedeemed: number;
  pointsDiscount: number;
  total: number;
  currency: string;
  departAt?: string | null;
  arrivalAt?: string | null;
  returnAt?: string | null;
  returnArrivalAt?: string | null;
  pointsBalance: number;
  maxRedeemablePoints: number;
  pesoValuePerPoint: number;
  estimatedPointsEarned: number;
  available: boolean;
  unavailableReason?: string | null;
}
export interface Passenger {
  id: string;
  fullName: string;
  birthDate?: string | null;
  nationality?: string | null;
  idDocumentNo?: string | null;
  isLead: boolean;
}
export interface Reservation {
  id: string;
  bookingRef: string;
  status: ReservationStatus;
  tripType: TripType;
  departAt: string;
  arrivalAt: string;
  returnAt?: string | null;
  returnArrivalAt?: string | null;
  estFlightMinutes: number;
  distanceKm: number;
  paxCount: number;
  insured: boolean;
  baseFare: number;
  insuranceFee: number;
  discountPercent: number;
  discountAmount: number;
  pointsRedeemed: number;
  pointsDiscount: number;
  totalAmount: number;
  currency: string;
  specialRequests?: string | null;
  holdExpiresAt?: string | null;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  completedAt?: string | null;
  createdAt: string;
  customer: UserSummary;
  aircraft: AircraftSummary;
  origin: AirportSummary;
  destination: AirportSummary;
  passengers: Passenger[];
  payments: Payment[];
  amountPaid: number;
  amountRefunded: number;
  pointsEarned: number;
  canPay: boolean;
  canCancel: boolean;
  canComplete: boolean;
  canEditDetails: boolean;
}
export interface CancellationPreview {
  canCancel: boolean;
  refundPercent: number;
  amountPaid: number;
  refundAmount: number;
  pointsRestored: number;
  message: string;
}
export interface Ticket {
  reservation: Reservation;
  crew: CrewPublic[];
  operatorName: string;
  operatorPhone?: string | null;
  issuedAt: string;
}
export interface BookingVerification {
  bookingRef: string;
  status: ReservationStatus;
  valid: boolean;
  tripType: TripType;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departAt: string;
  returnAt?: string | null;
  aircraftModel: string;
  registrationNo: string;
  paxCount: number;
}

// ---------------- Payments, wallet, membership, rewards ----------------
export interface Payment {
  id: string;
  userId: string;
  customerName: string;
  reservationId?: string | null;
  bookingRef?: string | null;
  purpose: PaymentPurpose;
  method: PaymentMethod;
  methodDetail?: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  gatewayRef?: string | null;
  failureReason?: string | null;
  refundAmount?: number | null;
  refundedAt?: string | null;
  description?: string | null;
  createdAt: string;
  paidAt?: string | null;
}
export interface CheckoutResult {
  success: boolean;
  message: string;
  payment: Payment;
  reservationStatus?: ReservationStatus | null;
  walletBalance?: number | null;
  subscriptionTierName?: string | null;
  subscriptionExpiresAt?: string | null;
}
export interface SandboxInfo {
  cards: { number: string; brand: string; behaviour: string }[];
  rules: string[];
}
export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amount: number;
  balanceAfter: number;
  description: string;
  paymentId?: string | null;
  reservationId?: string | null;
  bookingRef?: string | null;
  createdAt: string;
}
export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  currency: string;
  updatedAt: string;
  transactions: WalletTransaction[];
}
export interface AdminWallet {
  id: string;
  userId: string;
  customerName: string;
  email: string;
  balance: number;
  currency: string;
  transactionCount: number;
  updatedAt: string;
}
export interface SubscriptionTier {
  id: string;
  name: string;
  monthlyFee: number;
  discountPercent: number;
  pointsMultiplier: number;
  description?: string | null;
  isActive: boolean;
  sortOrder: number;
  memberCount: number;
}
export interface MySubscription {
  currentTier?: TierSummary | null;
  expiresAt?: string | null;
  isPaidTierActive: boolean;
  availableTiers: SubscriptionTier[];
}
export interface Reward {
  id: string;
  userId: string;
  customerName: string;
  reservationId?: string | null;
  bookingRef?: string | null;
  points: number;
  type: RewardType;
  description?: string | null;
  createdAt: string;
  expiresAt?: string | null;
}
export interface RewardRule {
  id: string;
  name: string;
  pointsPer100Php: number;
  pesoValuePerPoint: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  expiryMonths: number;
  isActive: boolean;
  updatedAt: string;
}
export interface RewardSummary {
  balance: number;
  pesoValue: number;
  expiringIn30Days: number;
  lifetimeEarned: number;
  rule?: RewardRule | null;
  tier?: TierSummary | null;
  entries: Reward[];
}

// ---------------- Live flights ----------------
export interface LiveFlightData {
  id: string;
  aircraftId: string;
  aircraftModel: string;
  registrationNo: string;
  reservationId?: string | null;
  bookingRef?: string | null;
  source: string;
  latitude?: number | null;
  longitude?: number | null;
  altitudeFt?: number | null;
  groundSpeedKts?: number | null;
  headingDeg?: number | null;
  flightStatus: FlightStatus;
  updatedAt: string;
}
export interface TrackPoint {
  lat: number;
  lng: number;
}
export interface LiveStatus {
  reservationId: string;
  bookingRef: string;
  reservationStatus: ReservationStatus;
  flightStatus: FlightStatus;
  source: string;
  leg: number;
  progressPercent: number;
  latitude?: number | null;
  longitude?: number | null;
  altitudeFt?: number | null;
  groundSpeedKts?: number | null;
  headingDeg?: number | null;
  updatedAt: string;
  legDepartAt: string;
  legArrivalAt: string;
  legOrigin: AirportSummary;
  legDestination: AirportSummary;
  aircraft: AircraftSummary;
  track: TrackPoint[];
  plannedRoute: TrackPoint[];
  message: string;
}

// ---------------- Reports ----------------
export interface LabelValue {
  label: string;
  value: number;
  count: number;
}
export interface RouteReportRow {
  origin: string;
  destination: string;
  route: string;
  bookings: number;
  passengers: number;
  revenue: number;
  avgLoadFactorPercent: number;
}
export interface SalesReportRow {
  date: string;
  gatewayRef: string;
  customer: string;
  purpose: PaymentPurpose;
  method: PaymentMethod;
  status: PaymentStatus;
  bookingRef?: string | null;
  amount: number;
  refunded: number;
  net: number;
}
export interface UtilizationReportRow {
  aircraftId: string;
  aircraft: string;
  registrationNo: string;
  category: AircraftCategory;
  operator: string;
  flights: number;
  flightHours: number;
  utilizationPercent: number;
  avgLoadFactorPercent: number;
  revenue: number;
}
export interface ReportEnvelope<T> {
  from: string;
  to: string;
  rows: T[];
  totals: Record<string, number>;
}
export interface AdminDashboard {
  totalBookings: number;
  pendingBookings: number;
  upcomingFlights: number;
  completedFlights: number;
  cancelledBookings: number;
  flightsInAir: number;
  grossRevenue: number;
  refunds: number;
  netRevenue: number;
  walletTopups: number;
  subscriptionRevenue: number;
  platformCommission: number;
  activeAircraft: number;
  customers: number;
  owners: number;
  pendingOwnerVerifications: number;
  failedPayments30d: number;
  utilizationPercent30d: number;
  revenueByMonth: MonthValue[];
  bookingsByStatus: LabelValue[];
  revenueByCategory: LabelValue[];
  topRoutes: RouteReportRow[];
  upcomingDepartures: Reservation[];
  recentPayments: Payment[];
}
export interface AuditLog {
  id: string;
  userId?: string | null;
  userName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}
export interface PublicStats {
  aircraft: number;
  jets: number;
  helicopters: number;
  turboprops: number;
  airports: number;
  heliports: number;
  completedFlights: number;
  operators: number;
}
