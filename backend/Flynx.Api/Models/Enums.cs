namespace Flynx.Api.Models;

// All enums are stored in the database as UPPER_SNAKE_CASE text (e.g. CoPilot -> "CO_PILOT")
// and returned by the API in the same format. See Data/EnumText.cs.

public enum UserRole { Customer, Owner, Admin }

public enum VerificationStatus { Pending, Verified, Rejected, Suspended }

public enum AirportType { Airport, Heliport }

public enum AircraftCategory { Jet, Helicopter, Turboprop, Piston }

public enum AircraftStatus { Active, Maintenance, Inactive }

public enum CrewRole { Pilot, CoPilot, CabinCrew, Engineer }

public enum TripType { OneWay, RoundTrip }

public enum ReservationStatus { Pending, Confirmed, Cancelled, Completed }

public enum PaymentPurpose { Reservation, WalletTopup, Subscription }

public enum PaymentMethod { Card, Ewallet, BankTransfer, Crypto, Wallet }

public enum PaymentStatus { Pending, Paid, Failed, Refunded }

public enum FlightStatus { Scheduled, InFlight, Landed, Delayed, Cancelled }

public enum WalletTransactionType { Topup, Payment, Refund, Subscription, Reward, Adjustment }

public enum RewardType { Earned, Redeemed, Bonus, Expired, Adjustment }
