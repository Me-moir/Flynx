# 2. Database design

FLYNX uses PostgreSQL on Supabase. The tables are generated from the C# classes in `backend/Flynx.Api/Models` by Entity Framework Core Code-First migrations (`backend/Flynx.Api/Data/Migrations`). EF Core turns C# names into snake_case, so the class `CrewMember` becomes the table `crew_members` and the property `LicenseNo` becomes the column `license_no`.

There are 15 tables:

- **8 from the Master File**, some with extra columns: users, owners, airports, aircraft, crew_members, reservations, payments, live_flight_data.
- **3 added in the Master File's updated ERD**: subscription_tiers, topup_wallets, rewards.
- **4 added to close gaps** (see [requirements](01-requirements.md), section 1.1): reservation_passengers, wallet_transactions, reward_rules, audit_logs.

## 2.1 Entity-relationship diagram

GitHub and VS Code (with a Mermaid extension) draw this diagram. Each box lists the primary key (PK), foreign keys (FK), unique keys (UK) and the main columns. Every column is listed in section 2.3.

```mermaid
erDiagram
    SUBSCRIPTION_TIERS |o--o{ USERS : "held by"
    USERS ||--o| OWNERS : "operator profile"
    USERS ||--o| TOPUP_WALLETS : "owns"
    USERS ||--o{ RESERVATIONS : "books"
    USERS ||--o{ PAYMENTS : "pays"
    USERS ||--o{ REWARDS : "earns"
    USERS |o--o{ AUDIT_LOGS : "performs"
    OWNERS ||--o{ AIRCRAFT : "lists"
    AIRPORTS ||--o{ AIRCRAFT : "home base of"
    AIRPORTS ||--o{ RESERVATIONS : "origin of"
    AIRPORTS ||--o{ RESERVATIONS : "destination of"
    AIRCRAFT ||--o{ CREW_MEMBERS : "crewed by"
    AIRCRAFT ||--o{ RESERVATIONS : "chartered in"
    AIRCRAFT ||--o{ LIVE_FLIGHT_DATA : "tracked by"
    RESERVATIONS ||--|{ RESERVATION_PASSENGERS : "carries"
    RESERVATIONS |o--o{ PAYMENTS : "paid by"
    RESERVATIONS |o--o{ LIVE_FLIGHT_DATA : "flown as"
    RESERVATIONS |o--o{ REWARDS : "earns or uses"
    TOPUP_WALLETS ||--o{ WALLET_TRANSACTIONS : "history"
    PAYMENTS |o--o{ WALLET_TRANSACTIONS : "funds"
    RESERVATIONS |o--o{ WALLET_TRANSACTIONS : "relates to"

    USERS {
        uuid id PK
        uuid auth_user_id UK "Supabase Auth account"
        varchar(10) role "CUSTOMER, OWNER or ADMIN"
        varchar(50) first_name
        varchar(50) last_name
        varchar(150) email UK
        uuid subscription_tier_id FK
        timestamptz subscription_expires_at
    }
    OWNERS {
        uuid id PK
        uuid user_id FK, UK
        varchar(100) license_cert
        varchar(10) verification_status
    }
    AIRPORTS {
        uuid id PK
        varchar(4) code UK
        varchar(150) name
        varchar(10) type "AIRPORT or HELIPORT"
        numeric(9_6) latitude
        numeric(9_6) longitude
    }
    AIRCRAFT {
        uuid id PK
        uuid owner_id FK
        uuid home_airport_id FK
        varchar(10) registration_no UK
        varchar(100) model
        varchar(12) category
        int seat_capacity
        numeric(12_2) hourly_rate
        varchar(100) insurance_policy
    }
    CREW_MEMBERS {
        uuid id PK
        uuid aircraft_id FK
        varchar(100) name
        varchar(12) role
        varchar(50) license_no
    }
    RESERVATIONS {
        uuid id PK
        varchar(8) booking_ref UK
        uuid user_id FK
        uuid aircraft_id FK
        uuid origin_airport_id FK
        uuid dest_airport_id FK
        timestamptz depart_at
        int pax_count
        boolean insured
        varchar(12) status
        numeric(12_2) total_amount
    }
    RESERVATION_PASSENGERS {
        uuid id PK
        uuid reservation_id FK
        varchar(100) full_name
        boolean is_lead
    }
    PAYMENTS {
        uuid id PK
        uuid user_id FK
        uuid reservation_id FK "empty for top-ups and memberships"
        varchar(14) purpose
        varchar(15) method
        numeric(12_2) amount
        varchar(10) status
    }
    LIVE_FLIGHT_DATA {
        uuid id PK
        uuid aircraft_id FK
        uuid reservation_id FK
        varchar(20) source
        numeric(9_6) latitude
        numeric(9_6) longitude
        varchar(12) flight_status
    }
    SUBSCRIPTION_TIERS {
        uuid id PK
        varchar(30) name UK
        numeric(10_2) monthly_fee
        numeric(5_2) discount_percent
        numeric(3_1) points_multiplier
    }
    TOPUP_WALLETS {
        uuid id PK
        uuid user_id FK, UK
        numeric(12_2) balance
        varchar(3) currency
    }
    WALLET_TRANSACTIONS {
        uuid id PK
        uuid wallet_id FK
        uuid payment_id FK
        uuid reservation_id FK
        varchar(12) type
        numeric(12_2) amount
    }
    REWARDS {
        uuid id PK
        uuid user_id FK
        uuid reservation_id FK
        int points
        varchar(10) type
    }
    REWARD_RULES {
        uuid id PK
        varchar(60) name
        numeric(6_2) points_per_100_php
        boolean is_active
    }
    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        varchar(60) action
        varchar(40) entity_type
    }
```

Mermaid can't draw commas inside a type, so `numeric(12_2)` in the diagram means `numeric(12,2)`.

## 2.2 Relationships

| Parent | Child | Cardinality | Foreign key | On delete | Meaning |
|---|---|---|---|---|---|
| subscription_tiers | users | 1 to many, optional | users.subscription_tier_id | restrict | Many customers can hold the same tier. Empty means the free tier. |
| users | owners | 1 to 0 or 1 | owners.user_id (unique) | cascade | An owner account has one operator profile. |
| users | topup_wallets | 1 to 0 or 1 | topup_wallets.user_id (unique) | cascade | Each customer has at most one wallet (BR-05). |
| users | reservations | 1 to many | reservations.user_id | restrict | A customer makes many reservations. |
| users | payments | 1 to many | payments.user_id | restrict | Who paid. |
| users | rewards | 1 to many | rewards.user_id | cascade | A customer's points ledger. |
| users | audit_logs | 1 to many, optional | audit_logs.user_id | set null | Who made a change. Empty for system jobs. |
| owners | aircraft | 1 to many | aircraft.owner_id | restrict | An owner lists many aircraft (BR-07). |
| airports | aircraft | 1 to many | aircraft.home_airport_id | restrict | An airport is the base of many aircraft (BR-07). |
| airports | reservations | 1 to many (twice) | reservations.origin_airport_id, reservations.dest_airport_id | restrict | Used as both origin and destination (BR-02). |
| aircraft | crew_members | 1 to many | crew_members.aircraft_id | cascade | An aircraft has a pilot and crew. |
| aircraft | reservations | 1 to many | reservations.aircraft_id | restrict | An aircraft is chartered many times. |
| aircraft | live_flight_data | 1 to many | live_flight_data.aircraft_id | cascade | Position reports for an aircraft. |
| reservations | reservation_passengers | 1 to 1 or more | reservation_passengers.reservation_id | cascade | Everyone on board. |
| reservations | payments | 1 to many, optional | payments.reservation_id | restrict | A reservation can have several payment attempts (BR-04). |
| reservations | live_flight_data | 1 to many, optional | live_flight_data.reservation_id | cascade | Positions recorded while this booking was flown. |
| reservations | rewards | 1 to many, optional | rewards.reservation_id | set null | Points earned by, or used on, a booking. |
| topup_wallets | wallet_transactions | 1 to many | wallet_transactions.wallet_id | cascade | Every change to a wallet's balance. |
| payments | wallet_transactions | 1 to many, optional | wallet_transactions.payment_id | set null | The payment behind a top-up or wallet payment. |
| reservations | wallet_transactions | 1 to many, optional | wallet_transactions.reservation_id | set null | The booking a wallet payment or refund was for. |

"Restrict" means the parent can't be deleted while children exist: an airport with based aircraft or bookings can't be deleted, for example. The app explains this and offers to hide the record instead.

## 2.3 Data dictionary

Key: PK primary key, FK foreign key, UK unique. "Null" says whether the column can be empty. Validation lists the C# Data Annotations on the model class. The request classes in `backend/Flynx.Api/Dtos` repeat them with friendly error messages, such as `[Required(ErrorMessage = "Airport code is required.")]`. Every table's `id` is a `uuid` (C# `Guid`) generated by the database with `gen_random_uuid()`. `created_at` and `updated_at` are filled in automatically by `AppDbContext.SaveChangesAsync`. All times are stored in UTC (`timestamptz`).

Fixed lists of values (roles, statuses and types) are C# enums. They are stored as readable UPPER_SNAKE_CASE text, such as `CO_PILOT`, and a CHECK constraint allows only the listed values.

### users (module: Users, Jekk)

Every person who can sign in: customers, operators and administrators. Passwords are kept by Supabase Auth, never here.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique user identifier |
| auth_user_id | uuid | UK | Yes | `Guid? AuthUserId` | | Supabase Auth account id. Empty until the person first signs in. |
| role | varchar(10) | | No | `UserRole Role` | `[Required]` | CUSTOMER, OWNER or ADMIN |
| first_name | varchar(50) | | No | `string FirstName` | `[Required, MaxLength(50)]` | Juan |
| middle_name | varchar(50) | | Yes | `string? MiddleName` | `[MaxLength(50)]` | Santos |
| last_name | varchar(50) | | No | `string LastName` | `[Required, MaxLength(50)]` | Dela Cruz |
| email | varchar(150) | UK | No | `string Email` | `[Required, MaxLength(150), EmailAddress]` | Sign-in and notice address |
| birthday | date | | Yes | `DateOnly? Birthday` | Required for customers and owners in the forms, `[MinimumAge(18)]` | 1986-06-12 |
| address | varchar(255) | | Yes | `string? Address` | `[MaxLength(255)]` | Home or billing address |
| phone_no | varchar(20) | | Yes | `string? PhoneNo` | `[MaxLength(20)]` | +63 917 123 4567 |
| subscription_tier_id | uuid | FK → subscription_tiers | Yes | `Guid? SubscriptionTierId` | | Paid membership. Empty means the free tier. |
| subscription_expires_at | timestamptz | | Yes | `DateTime? SubscriptionExpiresAt` | | When the paid tier stops applying |
| is_active | boolean | | No | `bool IsActive` | | False blocks sign-in |
| created_at, updated_at | timestamptz | | No | `DateTime` | | Row timestamps |
| last_login_at | timestamptz | | Yes | `DateTime? LastLoginAt` | | Last sign-in |

### owners (module: Owners, Min)

Operator profile for a user with role OWNER. Name, email, birthday, address and phone stay in `users`, so they aren't stored twice.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique owner identifier |
| user_id | uuid | FK → users, UK | No | `Guid UserId` | `[Required]` | The owner's account |
| license_cert | varchar(100) | | No | `string LicenseCert` | `[Required, MaxLength(100)]` | Air Operator Certificate, pilot licence or ownership certificate, such as CAAP-AOC-2019-0147 |
| company_name | varchar(150) | | Yes | `string? CompanyName` | `[MaxLength(150)]` | Santos Aviation Group |
| verification_status | varchar(10) | | No | `VerificationStatus VerificationStatus` | `[Required]` | PENDING, VERIFIED, REJECTED or SUSPENDED |
| verified_at | timestamptz | | Yes | `DateTime? VerifiedAt` | | When an admin verified the operator |
| verification_notes | varchar(255) | | Yes | `string? VerificationNotes` | `[MaxLength(255)]` | Note to the operator. Required when rejecting or suspending. |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Row timestamp |

### airports (module: Airports, Lynx)

Airports and heliports used as aircraft bases and trip endpoints.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique airport identifier |
| code | varchar(4) | UK | No | `string Code` | `[Required, StringLength(4, MinimumLength = 3)]` | IATA or ICAO code, such as MNL |
| name | varchar(150) | | No | `string Name` | `[Required, MaxLength(150)]` | Ninoy Aquino International Airport |
| city | varchar(100) | | No | `string City` | `[Required, MaxLength(100)]` | Manila |
| country | varchar(100) | | No | `string Country` | `[Required, MaxLength(100)]` | Philippines |
| type | varchar(10) | | No | `AirportType Type` | `[Required]` | AIRPORT or HELIPORT. Heliports take helicopters only. |
| latitude | numeric(9,6) | | No | `decimal Latitude` | `[Range(-90, 90)]` | 14.508600. Used for distance, flight time and maps. |
| longitude | numeric(9,6) | | No | `decimal Longitude` | `[Range(-180, 180)]` | 121.019400 |
| is_active | boolean | | No | `bool IsActive` | | False hides it from search and booking |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Row timestamp |

### aircraft (module: Aircraft, Luis)

An aircraft an operator lists for charter. The whole aircraft is booked, not single seats.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique aircraft identifier |
| owner_id | uuid | FK → owners | No | `Guid OwnerId` | `[Required]` | The operator (BR-07) |
| home_airport_id | uuid | FK → airports | No | `Guid HomeAirportId` | `[Required]` | Where it is based (BR-07) |
| registration_no | varchar(10) | UK | No | `string RegistrationNo` | `[Required, MaxLength(10)]` | Tail number, such as RP-C3003 |
| model | varchar(100) | | No | `string Model` | `[Required, MaxLength(100)]` | Embraer Phenom 300E |
| category | varchar(12) | | No | `AircraftCategory Category` | `[Required]` | JET, HELICOPTER, TURBOPROP or PISTON |
| seat_capacity | integer | | No | `int SeatCapacity` | `[Range(1, 50)]` | Maximum passengers (BR-01) |
| cruise_speed_kts | integer | | No | `int CruiseSpeedKts` | `[Range(60, 650)]` | Used to estimate flight time |
| range_nm | integer | | No | `int RangeNm` | `[Range(50, 8000)]` | Longer trips are rejected (BR-11) |
| hourly_rate | numeric(12,2) | | No | `decimal HourlyRate` | `[Range(1000, 5000000)]` | Charter price per flight hour, PHP |
| insurance_policy | varchar(100) | | No | `string InsurancePolicy` | `[Required, MaxLength(100)]` | Policy number covering the aircraft |
| year_built | integer | | Yes | `int? YearBuilt` | `[Range(1950, 2100)]` | 2020 |
| image_url | varchar(500) | | Yes | `string? ImageUrl` | `[MaxLength(500)]` | Photo for the listing |
| description | varchar(1000) | | Yes | `string? Description` | `[MaxLength(1000)]` | Shown to customers |
| status | varchar(12) | | No | `AircraftStatus Status` | `[Required]` | ACTIVE, MAINTENANCE or INACTIVE. Only active aircraft can be booked. |
| created_at, updated_at | timestamptz | | No | `DateTime` | | Row timestamps |

### crew_members (module: Crew members, Rence)

Pilots and crew assigned to one aircraft.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique crew member identifier |
| aircraft_id | uuid | FK → aircraft | No | `Guid AircraftId` | `[Required]` | Aircraft the person flies on |
| name | varchar(100) | | No | `string Name` | `[Required, MaxLength(100)]` | Capt. Victor Aguilar |
| role | varchar(12) | | No | `CrewRole Role` | `[Required]` | PILOT, CO_PILOT, CABIN_CREW or ENGINEER |
| license_no | varchar(50) | | Yes | `string? LicenseNo` | `[MaxLength(50)]`; required for PILOT and CO_PILOT (BR-03) | CAAP-ATPL-0013320 |
| license_expiry | date | | Yes | `DateOnly? LicenseExpiry` | | An expired licence doesn't count towards bookability (BR-10) |
| phone_no | varchar(20) | | Yes | `string? PhoneNo` | `[MaxLength(20)]` | Mobile number |
| is_active | boolean | | No | `bool IsActive` | | False takes the person off the roster |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Row timestamp |

### reservations (module: Reservations, Luis)

A customer's charter of one aircraft for a one-way or round trip, with the price breakdown frozen at booking time.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique reservation identifier |
| booking_ref | varchar(8) | UK | No | `string BookingRef` | `[Required, MaxLength(8)]` | Shown on the e-ticket, such as VM9W5F |
| user_id | uuid | FK → users | No | `Guid UserId` | `[Required]` | Customer who booked |
| aircraft_id | uuid | FK → aircraft | No | `Guid AircraftId` | `[Required]` | Aircraft chartered |
| origin_airport_id | uuid | FK → airports | No | `Guid OriginAirportId` | `[Required]` | Departure airport |
| dest_airport_id | uuid | FK → airports | No | `Guid DestAirportId` | `[Required]`; must differ from origin (BR-02) | Arrival airport |
| trip_type | varchar(10) | | No | `TripType TripType` | `[Required]` | ONE_WAY or ROUND_TRIP |
| depart_at | timestamptz | | No | `DateTime DepartAt` | | Outbound departure |
| return_at | timestamptz | | Yes | `DateTime? ReturnAt` | Required for round trips, after the outbound flight | Return departure |
| est_flight_minutes | integer | | No | `int EstFlightMinutes` | `[Range(1, 2000)]` | Estimated time of one leg |
| distance_km | numeric(8,1) | | No | `decimal DistanceKm` | | Great-circle distance |
| block_start_at, block_end_at | timestamptz | | No | `DateTime` | | When the aircraft is taken, including preparation and turnaround (BR-08) |
| pax_count | integer | | No | `int PaxCount` | `[Range(1, 50)]`; at most the seat capacity (BR-01) | Passengers |
| insured | boolean | | No | `bool Insured` | | Trip insurance chosen (FR-09) |
| status | varchar(12) | | No | `ReservationStatus Status` | `[Required]` | PENDING, CONFIRMED, CANCELLED or COMPLETED |
| base_fare | numeric(12,2) | | No | `decimal BaseFare` | | Billable hours × legs × hourly rate |
| insurance_fee | numeric(12,2) | | No | `decimal InsuranceFee` | | ₱1,500 per passenger per leg if insured |
| discount_percent, discount_amount | numeric(5,2), numeric(12,2) | | No | `decimal` | | Membership discount (FR-28) |
| points_redeemed, points_discount | integer, numeric(12,2) | | No | `int`, `decimal` | | Points used and the pesos they took off (FR-30) |
| total_amount | numeric(12,2) | | No | `decimal TotalAmount` | | What the customer pays |
| currency | varchar(3) | | No | `string Currency` | `[Required, MaxLength(3)]` | PHP |
| special_requests | varchar(500) | | Yes | `string? SpecialRequests` | `[MaxLength(500)]` | Notes for the operator |
| hold_expires_at | timestamptz | | Yes | `DateTime? HoldExpiresAt` | | End of the 30-minute payment hold (BR-09) |
| confirmed_at, cancelled_at, completed_at | timestamptz | | Yes | `DateTime?` | | Status change times |
| cancellation_reason | varchar(255) | | Yes | `string? CancellationReason` | `[MaxLength(255)]` | Why it was cancelled |
| created_at, updated_at | timestamptz | | No | `DateTime` | | Row timestamps |

### reservation_passengers (module: Reservations, Luis; new)

Everyone flying on a reservation. The first passenger is the lead contact.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique passenger row |
| reservation_id | uuid | FK → reservations | No | `Guid ReservationId` | `[Required]` | The booking |
| full_name | varchar(100) | | No | `string FullName` | `[Required, MaxLength(100)]` | As on the passenger's ID |
| birth_date | date | | Yes | `DateOnly? BirthDate` | | Optional |
| nationality | varchar(60) | | Yes | `string? Nationality` | `[MaxLength(60)]` | Optional |
| id_document_no | varchar(30) | | Yes | `string? IdDocumentNo` | `[MaxLength(30)]` | Passport or government ID, optional |
| is_lead | boolean | | No | `bool IsLead` | | Lead passenger |

### payments (module: Payments, Jared)

Every payment attempt, through the sandbox gateway or the FLYNX wallet. Also records wallet top-ups and membership fees, so `reservation_id` is only required when `purpose` is RESERVATION.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique payment identifier |
| user_id | uuid | FK → users | No | `Guid UserId` | `[Required]` | Customer who paid |
| reservation_id | uuid | FK → reservations | Yes | `Guid? ReservationId` | Required when purpose is RESERVATION (CHECK) | Booking being paid |
| purpose | varchar(14) | | No | `PaymentPurpose Purpose` | `[Required]` | RESERVATION, WALLET_TOPUP or SUBSCRIPTION |
| method | varchar(15) | | No | `PaymentMethod Method` | `[Required]` | CARD, EWALLET, BANK_TRANSFER, CRYPTO or WALLET |
| method_detail | varchar(60) | | Yes | `string? MethodDetail` | `[MaxLength(60)]` | Masked label, such as VISA •••• 4242. Card numbers are never stored. |
| amount | numeric(12,2) | | No | `decimal Amount` | `[Range(0.01, 100000000)]` | Amount charged |
| currency | varchar(3) | | No | `string Currency` | `[Required, MaxLength(3)]` | PHP |
| status | varchar(10) | | No | `PaymentStatus Status` | `[Required]` | PENDING, PAID, FAILED or REFUNDED |
| gateway_ref | varchar(40) | UK | Yes | `string? GatewayRef` | `[MaxLength(40)]` | Gateway transaction id |
| failure_reason | varchar(255) | | Yes | `string? FailureReason` | `[MaxLength(255)]` | Why it failed |
| refund_amount | numeric(12,2) | | Yes | `decimal? RefundAmount` | Not more than the amount (CHECK) | Amount refunded so far |
| refunded_at | timestamptz | | Yes | `DateTime? RefundedAt` | | Refund time |
| description | varchar(255) | | Yes | `string? Description` | `[MaxLength(255)]` | What it was for |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Attempt time |
| paid_at | timestamptz | | Yes | `DateTime? PaidAt` | | Empty until paid |

### live_flight_data (module: Live flight, Shawn)

Position and status reports for an aircraft, tied to the booking being flown.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique report identifier |
| aircraft_id | uuid | FK → aircraft | No | `Guid AircraftId` | `[Required]` | Aircraft reported |
| reservation_id | uuid | FK → reservations | Yes | `Guid? ReservationId` | | Booking being flown |
| source | varchar(20) | | No | `string Source` | `[Required, MaxLength(20)]` | SIMULATOR, MANUAL, or a feed name |
| latitude, longitude | numeric(9,6) | | Yes | `decimal?` | `[Range(-90, 90)]`, `[Range(-180, 180)]` | Position |
| altitude_ft | integer | | Yes | `int? AltitudeFt` | `[Range(0, 60000)]` | Altitude |
| ground_speed_kts | integer | | Yes | `int? GroundSpeedKts` | `[Range(0, 700)]` | Speed |
| heading_deg | integer | | Yes | `int? HeadingDeg` | `[Range(0, 359)]` | Heading |
| flight_status | varchar(12) | | No | `FlightStatus FlightStatus` | `[Required]` | SCHEDULED, IN_FLIGHT, LANDED, DELAYED or CANCELLED |
| updated_at | timestamptz | | No | `DateTime UpdatedAt` | | Time of the report |

### subscription_tiers (module: Payments, Jared)

Membership plans.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique tier identifier |
| name | varchar(30) | UK | No | `string Name` | `[Required, MaxLength(30)]` | Basic, Silver, Gold, Platinum |
| monthly_fee | numeric(10,2) | | No | `decimal MonthlyFee` | `[Range(0, 100000)]` | 0 for the free tier |
| discount_percent | numeric(5,2) | | No | `decimal DiscountPercent` | `[Range(0, 50)]` | Off the base fare |
| points_multiplier | numeric(3,1) | | No | `decimal PointsMultiplier` | `[Range(1, 5)]` | Multiplies points earned |
| description | varchar(255) | | Yes | `string? Description` | `[MaxLength(255)]` | Benefits summary |
| is_active | boolean | | No | `bool IsActive` | | False takes it off sale |
| sort_order | integer | | No | `int SortOrder` | | Display order |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Row timestamp |

### topup_wallets (module: Payments, Jared)

One stored-value wallet per customer.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique wallet identifier |
| user_id | uuid | FK → users, UK | No | `Guid UserId` | `[Required]` | Owner of the wallet (BR-05) |
| balance | numeric(12,2) | | No | `decimal Balance` | `[Range(0, 100000000)]`; CHECK `balance >= 0` | Current balance |
| currency | varchar(3) | | No | `string Currency` | `[Required, MaxLength(3)]` | PHP |
| updated_at | timestamptz | | No | `DateTime UpdatedAt` | | Last change |

### wallet_transactions (module: Payments, Jared; new)

Every change to a wallet balance.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique transaction identifier |
| wallet_id | uuid | FK → topup_wallets | No | `Guid WalletId` | `[Required]` | The wallet |
| type | varchar(12) | | No | `WalletTransactionType Type` | `[Required]` | TOPUP, PAYMENT, REFUND, SUBSCRIPTION, REWARD or ADJUSTMENT |
| amount | numeric(12,2) | | No | `decimal Amount` | | Positive is money in, negative is money out |
| balance_after | numeric(12,2) | | No | `decimal BalanceAfter` | | Balance after this change |
| payment_id | uuid | FK → payments | Yes | `Guid? PaymentId` | | Related payment |
| reservation_id | uuid | FK → reservations | Yes | `Guid? ReservationId` | | Related booking |
| description | varchar(255) | | No | `string Description` | `[Required, MaxLength(255)]` | Shown in the wallet history |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | When it happened |

### rewards (module: Payments, Jared)

The points ledger. A customer's balance is the sum of `points` (BR-06).

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique ledger entry |
| user_id | uuid | FK → users | No | `Guid UserId` | `[Required]` | Customer |
| reservation_id | uuid | FK → reservations | Yes | `Guid? ReservationId` | | Booking that earned or used the points |
| points | integer | | No | `int Points` | Sign must match the type (CHECK) | 450 or -2000 |
| type | varchar(10) | | No | `RewardType Type` | `[Required]` | EARNED and BONUS (positive), REDEEMED and EXPIRED (negative), ADJUSTMENT (either) |
| description | varchar(255) | | Yes | `string? Description` | `[MaxLength(255)]` | Shown in the points history |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | Entry time |
| expires_at | timestamptz | | Yes | `DateTime? ExpiresAt` | | When earned points expire (BR-18) |

### reward_rules (module: Payments, Jared; new)

How points are earned and redeemed. Exactly one rule is active (BR-17).

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique rule identifier |
| name | varchar(60) | | No | `string Name` | `[Required, MaxLength(60)]` | Standard rewards |
| points_per_100_php | numeric(6,2) | | No | `decimal PointsPer100Php` | `[Range(0, 100)]` | Points earned per ₱100 spent |
| peso_value_per_point | numeric(6,2) | | No | `decimal PesoValuePerPoint` | `[Range(0.01, 100)]` | Value of one point when redeemed |
| min_redeem_points | integer | | No | `int MinRedeemPoints` | `[Range(0, 1000000)]` | Fewest points per redemption |
| max_redeem_percent | numeric(5,2) | | No | `decimal MaxRedeemPercent` | `[Range(0, 100)]` | Largest share of a fare points can pay |
| expiry_months | integer | | No | `int ExpiryMonths` | `[Range(0, 120)]` | 0 means points never expire |
| is_active | boolean | | No | `bool IsActive` | Unique when true | The rule in use |
| created_at, updated_at | timestamptz | | No | `DateTime` | | Row timestamps |

### audit_logs (module: Users, Jekk; new)

Who did what and when.

| Column | Type | Key | Null | C# property | Validation | Description |
|---|---|---|---|---|---|---|
| id | uuid | PK | No | `Guid Id` | `[Key]` | Unique entry |
| user_id | uuid | FK → users | Yes | `Guid? UserId` | | Who did it. Empty for system jobs. |
| action | varchar(60) | | No | `string Action` | `[Required, MaxLength(60)]` | AIRPORT_CREATED, RESERVATION_CANCELLED and so on |
| entity_type | varchar(40) | | No | `string EntityType` | `[Required, MaxLength(40)]` | Airport, Reservation and so on |
| entity_id | varchar(64) | | Yes | `string? EntityId` | `[MaxLength(64)]` | Id of the record changed |
| details | text | | Yes | `string? Details` | | JSON with the important values |
| ip_address | varchar(45) | | Yes | `string? IpAddress` | `[MaxLength(45)]` | Request address |
| created_at | timestamptz | | No | `DateTime CreatedAt` | | When |

## 2.4 Constraints in the database

Besides primary keys, foreign keys and NOT NULL, the database itself rejects bad data, even data typed into the Supabase dashboard.

| Constraint | Table | Rule |
|---|---|---|
| Unique indexes | users (email, auth_user_id), owners (user_id), airports (code), aircraft (registration_no), reservations (booking_ref), payments (gateway_ref), subscription_tiers (name), topup_wallets (user_id), reward_rules (is_active where true) | No duplicates |
| `ck_*_role`, `ck_*_status`, `ck_*_type`, `ck_*_category`, `ck_*_method`, `ck_*_purpose` | all enum columns | Only the listed values |
| `ck_reservations_different_airports` | reservations | `origin_airport_id <> dest_airport_id` (BR-02) |
| `ck_reservations_pax_count` | reservations | `pax_count >= 1` |
| `ck_reservations_return_leg` | reservations | One-way trips have no return; round trips return after departure |
| `ck_reservations_amounts` | reservations | No negative money or points |
| `ck_reservations_block_window` | reservations | `block_end_at > block_start_at` |
| `ex_reservations_no_double_booking` | reservations | Exclusion constraint: no two PENDING or CONFIRMED bookings of the same aircraft with overlapping block windows (BR-08) |
| `ck_crew_members_pilot_license` | crew_members | Pilots and co-pilots need a licence number (BR-03) |
| `ck_aircraft_seat_capacity`, `ck_aircraft_specs` | aircraft | 1 to 50 seats; speed, range and rate above zero |
| `ck_airports_coordinates`, `ck_live_flight_data_position` | airports, live_flight_data | Valid latitude and longitude |
| `ck_payments_amount_positive`, `ck_payments_refund_amount` | payments | Amount above zero; refund not more than the amount |
| `ck_payments_reservation_required` | payments | Reservation payments must name the reservation |
| `ck_topup_wallets_balance_non_negative` | topup_wallets | `balance >= 0` (BR-05) |
| `ck_rewards_points_sign` | rewards | EARNED and BONUS positive, REDEEMED and EXPIRED negative, ADJUSTMENT not zero |
| `ck_subscription_tiers_values`, `ck_reward_rules_values` | subscription_tiers, reward_rules | Percentages from 0 to 100, no negative values |

Row level security is switched on for every table with no policies, and the `anon` and `authenticated` roles have no table privileges. Supabase's public Data API therefore can't read or change FLYNX data. Only the C# API, which connects as the database owner, can.

## 2.5 Sample data

When the `users` table is empty, the API loads realistic demo data on start (`backend/Flynx.Api/Data/DbSeeder.cs`):

- 10 users: 1 admin, 4 operators (one still waiting for verification) and 5 customers.
- 20 places: 17 airports in the Philippines, Hong Kong and Singapore, and 3 city heliports.
- 13 aircraft (jets, turboprops and helicopters) with 24 crew members.
- About 25 reservations over six months, with 120+ passengers, payments (including failed attempts and refunds), memberships, wallet activity and points.
- 4 membership tiers: Basic (free), Silver (₱1,500 a month, 5% off, 1.5× points), Gold (₱4,500, 10% off, 2×) and Platinum (₱12,000, 15% off, 3×).
- 1 points rule: 1 point per ₱100, 1 point is worth ₱1, at least 500 points per redemption, up to 50% of a fare, expiring after 12 months.
- One flight is kept in the air so live tracking can be shown at any time.

## 2.6 Database proof screenshot

The course asks for a screenshot of the generated tables with saved records. With Supabase:

1. Open the Supabase dashboard, then **Table Editor**. The 15 tables and `__EFMigrationsHistory` are listed on the left.
2. Open `reservations` (or any table) to show the saved rows.
3. **Database > Schema Visualizer** draws the same relationships as section 2.1.

The API's own status page at `http://localhost:5080/` also lists every table with its live row count and the applied migrations:

![API status page with row counts](screenshots/29-api-status-page.png)
