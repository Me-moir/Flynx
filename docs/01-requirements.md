# 1. Requirements and gap analysis

This is the requirements list from the Master File (section 2), checked against the finished system. Where the Master File was vague or silent, the gap is named and the decision FLYNX made is written down as a new requirement (FR-35 onwards) or business rule (BR-08 onwards). Requirement IDs in code comments use the same numbers.

Status key:

- **Done**: works as written.
- **Done, changed**: works, but the wording was corrected. The reason is given.
- **Partly**: part of it works. What's missing is stated.

## 1.1 Gaps found in the Master File

| # | Gap in the Master File | What FLYNX does |
|---|---|---|
| 1 | Open item 2.7: must owners be verified before listing aircraft? | Yes. New operators start as PENDING, and an admin verifies, rejects or suspends them. Only verified operators' aircraft can be booked (FR-35, BR-10). |
| 2 | The reliability NFR mentions double booking, but no rule says when an aircraft is busy. | Each booking blocks the aircraft from 60 minutes before departure (preparation) to 60 minutes after the last arrival (turnaround). Overlapping active bookings are rejected by the code and by a PostgreSQL exclusion constraint (BR-08). |
| 3 | Nothing stops an unpaid booking from holding an aircraft forever. | An unpaid booking holds the aircraft for 30 minutes, then is cancelled automatically (BR-09). |
| 4 | FR-23 shows refund status, but no refund policy exists. | Cancellation refunds depend on how early the customer cancels (BR-14). Refunds go back to the original card, e-wallet or FLYNX wallet. |
| 5 | No fares anywhere in the data dictionary. | Aircraft have an hourly rate, cruise speed and range. The fare comes from the great-circle distance between the two airports (BR-13). The full breakdown is stored on the reservation so the price never changes afterwards. |
| 6 | Tracker items 13 and 15 ask for round trips and a passenger details form, but RESERVATIONS has only `pax_count`. | Trips are one way or round trip, and a new RESERVATION_PASSENGERS table holds each passenger's name and optional ID details (FR-36). |
| 7 | Tracker item 14 asks for seat maps. | FLYNX charters the **whole aircraft**, so there are no individual seats to pick. Availability is per aircraft (gap 2) and the passenger count is checked against seat capacity (BR-01). |
| 8 | Tracker item 17 asks for a booking reference, e-ticket and confirmation email. | Each booking gets a 6-character reference. Confirmed bookings get a printable e-ticket with a QR code that opens a public check page (FR-38). |
| 9 | Constraint 2.6: "the wallet stores only the current balance". | A new WALLET_TRANSACTIONS table records every balance change (FR-39). |
| 10 | FR-18 manages "reward rules", but no table defines them. | A new REWARD_RULES table holds the earn rate, the peso value of a point, redemption limits and expiry. Exactly one rule is active at a time. |
| 11 | The auditability NFR has no table behind it. | A new AUDIT_LOGS table records who changed what and when. Admins can search it (FR-41). |
| 12 | USERS and OWNERS store the same personal details twice, and there is nowhere to keep administrators. | USERS holds every person (customer, owner or admin) with a `role`. OWNERS is a one-to-one profile holding only the licence, company and verification status. This removes the duplication (3NF). |
| 13 | FR-01 allows Google sign-in only. | Supabase Auth handles Google and email-with-password sign-in. FLYNX's database still stores no passwords: Supabase Auth keeps them hashed, outside FLYNX's tables. `google_id` became `auth_user_id`, which works for any sign-in method. |
| 14 | FR-32 depends on the Kayak API, already listed as unconfirmed in open item 2.7. | No live-position feed was available for this project. A built-in flight simulator writes positions for flights in the air, and operators or admins can post manual position reports. The `source` column keeps room for a real feed later (FR-32). |
| 15 | Open item 2.7: which payment gateway? | A built-in sandbox gateway accepts test cards, e-wallets, bank transfers and crypto, with no real money moving. Card numbers are never stored, only the brand and last 4 digits (FR-19). |
| 16 | Aircraft, airports and crew lack fields the rules need. | AIRCRAFT gains registration (tail) number, category (jet, helicopter, turboprop or piston), cruise speed, range, hourly rate and status. AIRPORTS gain type (airport or heliport) and coordinates. CREW_MEMBERS gain co-pilot, cabin crew and engineer roles, plus licence expiry. |
| 17 | How FLYNX earns money is not stated. | FLYNX keeps a 10% commission on booking revenue. Operator earnings are shown after commission (BR-16). |

## 1.2 Functional requirements

### Accounts and sign-in

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-01 | Users sign in through Supabase Auth with Google or with email and password. FLYNX's database stores no passwords. | Must | Done, changed (gap 13) | `/login`, `/owner/login`, `/admin/login`, `AccountController` |
| FR-02 | Customers, owners and administrators each use their own portal with a separate login. | Must | Done | Each portal accepts only its own role, in the page (`RoleGate`) and in the API (`[Authorize(Roles = ...)]`). |
| FR-03 | Customers manage their profile: name, email, birthday, address and phone number. | Must | Done | `/profile` |
| FR-04 | Owners register with last name, first name, optional middle name, email, birthday, address, phone number and licence or certificate number. | Must | Done | `/owner/register` |
| FR-05 | Admin access is restricted to authorised staff. | Must | Done | No public sign-up for admins. An admin adds the account in Customers and staff, and it links on first sign-in with the same email. |

### Customer portal

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-06 | Search aircraft by airport, date and number of passengers. | Must | Done | `/search`, `GET /api/aircraft/search`. Results can be filtered by aircraft type. |
| FR-07 | Create a reservation with aircraft, origin, destination, departure date and time, and passenger count. | Must | Done | `/book`, `POST /api/reservations` |
| FR-08 | Reject a reservation if the passenger count exceeds the aircraft's seat capacity or if origin and destination are the same. | Must | Done | Checked in the form, in `ReservationService` and by database CHECK constraints (BR-01, BR-02). |
| FR-09 | Choose whether to include insurance for the trip. | Must | Done | ₱1,500 per passenger per flight leg. |
| FR-10 | View reservations and their status (pending, confirmed, cancelled, completed) and cancel when allowed. | Must | Done | `/trips`, `/trips/{id}`. The refund is shown before the customer confirms the cancellation (BR-14). |
| FR-11 | View live flight status for a booked flight. | Should | Done | Map on `/trips/{id}`, refreshed every 15 seconds. |

### Owner portal

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-12 | Add and edit aircraft: model, seat capacity, home airport and insurance policy. | Must | Done | `/owner/aircraft` (also in the admin portal) |
| FR-13 | Add pilots and crew to an aircraft; a pilot must have a licence number. | Must | Done | `/owner/crew`. Co-pilots need a licence too, and licence expiry is tracked (BR-03). |
| FR-14 | View reservations made for the owner's aircraft. | Must | Done | `/owner/reservations` |

### Admin portal

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-15 | Manage users, owners and airports. | Must | Done | `/admin/users`, `/admin/owners`, `/admin/airports` |
| FR-16 | View and manage all reservations and payments. | Must | Done | `/admin/reservations`, `/admin/payments`: settle pending payments, refund, cancel, mark flown |
| FR-17 | View an analytics dashboard: bookings, revenue and aircraft utilisation. | Should | Done | `/admin` |
| FR-18 | Manage subscription tiers and reward rules. | Should | Done | `/admin/tiers`, `/admin/reward-rules` |

### Payments

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-19 | Pay through the payment gateway by card, e-wallet, bank transfer or crypto. | Must | Done, changed (gap 15) | Sandbox gateway, plus the FLYNX wallet. `/trips/{id}/pay` |
| FR-20 | Record every payment attempt with method, amount and status (pending, paid, failed, refunded). | Must | Done | PAYMENTS |
| FR-21 | Allow a customer to retry a failed payment on the same reservation. | Must | Done | Retry while the 30-minute hold lasts (BR-04, BR-09). |
| FR-22 | Confirm a reservation only after its payment is marked paid. | Must | Done | `PaymentService` |
| FR-23 | Show the refund status when a paid reservation is cancelled. | Should | Done | Trip page and payment history |

### Top-up wallet

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-24 | Each customer has one wallet with a balance and a currency (default PHP). | Must | Done | TOPUP_WALLETS (unique per user) |
| FR-25 | Customers top up the wallet through the payment gateway. | Must | Done | `/wallet` |
| FR-26 | Customers can pay for a reservation with wallet balance; the balance can never go below zero. | Must | Done | Checked in `WalletService` and by a CHECK constraint (BR-05). |

### Subscription tiers and rewards

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-27 | Customers can subscribe to a tier, each with a monthly fee, a discount and a points multiplier. | Should | Done | `/membership`. One month at a time, paid by any method including the wallet. There is no auto-renewal in the sandbox. |
| FR-28 | Apply the tier discount when a reservation is priced. | Should | Done | The discount applies to the base fare, not to insurance (BR-13). |
| FR-29 | Award reward points for completed reservations, scaled by the tier's points multiplier. | Should | Done | When a flight is marked flown (BR-15) |
| FR-30 | Allow customers to redeem points; record each earn, redeem, bonus and expiry as a ledger entry. | Should | Done | Points can take money off a booking or become wallet credit (`/rewards`). |
| FR-31 | Show the customer's current points balance. | Should | Done | `/rewards`, booking page |

### Live data and reporting

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-32 | Record live flight status and position per aircraft from a flight data source. | Should | Done, changed (gap 14) | LIVE_FLIGHT_DATA, `LiveFlightService`, `/owner/live`, `/admin/live` |
| FR-33 | Refresh live data at regular intervals while a flight is active. | Could | Done | Simulator every 30 seconds. A manual report overrides it for 15 minutes. |
| FR-34 | Copy operational data to the data warehouse for analytics. | Should | Partly | No data warehouse is in this project's scope. Every report downloads as CSV, ready to load into one (FR-40). |

### Added requirements (from the gaps)

| ID | Requirement | Priority | Status | Where |
|---|---|---|---|---|
| FR-35 | An admin verifies, rejects or suspends an operator, with a note to the operator. Only verified operators' aircraft can be booked. | Must | Done | `/admin/owners` |
| FR-36 | Customers choose one way or round trip and enter each passenger's name, with optional birth date, nationality and ID number. | Must | Done | `/book` |
| FR-37 | Before booking, show the full fare breakdown (base fare, insurance, membership discount, points) and keep it on the reservation. | Must | Done | `/book`, `POST /api/reservations/quote` |
| FR-38 | Every booking gets a reference. A confirmed booking has a printable e-ticket with a QR code that opens a public check page. Booking emails are sent when SMTP is set up. | Should | Done | `/trips/{id}/ticket`, `/verify/{ref}` |
| FR-39 | Keep a history of every wallet change: top-up, payment, refund, membership fee, points, admin adjustment. | Should | Done | WALLET_TRANSACTIONS, `/wallet`, `/admin/wallets` |
| FR-40 | Sales, routes and fleet-use reports for any period, printable and downloadable as CSV. | Should | Done | `/admin/reports` |
| FR-41 | Admins can browse an audit log of important changes. | Should | Done | `/admin/audit-logs` |
| FR-42 | People who sign in with email can reset a forgotten password by email link. | Should | Done | `/forgot-password`, `/reset-password` (Supabase Auth) |

## 1.3 Non-functional requirements

| Category | Requirement (Master File) | How FLYNX meets it |
|---|---|---|
| Performance | Pages load in under 3 seconds; search under 2 seconds. | Lists are paged, queries use indexes on status, dates and foreign keys, and read-only queries use `AsNoTracking`. Not load-tested. |
| Availability | 99.5% uptime. | Depends on hosting; not measured in this project. |
| Security | HTTPS; card data never stored; secrets outside the code; row level security. | Card numbers are never stored, only the brand and last 4 digits. Real keys live in `appsettings.Local.json` and `.env.local`, which git ignores. Row level security is switched on for every table with no policies, and Supabase's public `anon` and `authenticated` roles lose direct table access, so the data can only be reached through the C# API. Every API call that needs an account checks the Supabase token and the user's role. Use HTTPS when deployed. |
| Privacy | Data Privacy Act of 2012 (RA 10173). | Only the passenger details a charter needs are collected, and ID numbers are optional. Operators see only bookings for their own aircraft. |
| Scalability | Containers behind a load balancer. | The API keeps no session state (sign-in uses tokens), so more copies can run side by side. No container files are included. |
| Reliability | Booking and payment steps run in transactions. | Booking, payment, cancellation, refund and wallet changes each run in one database transaction, and the reservation row is locked while it changes. The exclusion constraint stops double booking even if two requests arrive together. |
| Usability | Works on desktop and mobile with a clear booking flow. | Responsive layouts, clear form errors next to each field, and the price shown before booking. |
| Auditability | Important actions are logged. | AUDIT_LOGS (FR-41) |
| Maintainability | Database changes follow the data dictionary and use versioned scripts. | EF Core Code-First migrations in `backend/Flynx.Api/Data/Migrations` |

## 1.4 Business rules

From the Master File:

| ID | Rule | Enforced by |
|---|---|---|
| BR-01 | A reservation's passenger count must not exceed the aircraft's seat capacity. | `ReservationService`; CHECK `pax_count >= 1`; seat capacity CHECK 1 to 50 |
| BR-02 | A reservation's origin and destination airports must differ. | Request validation; CHECK `ck_reservations_different_airports` |
| BR-03 | A crew member with the role PILOT must have a licence number. | Request validation; CHECK `ck_crew_members_pilot_license`. Co-pilots too. |
| BR-04 | A reservation can have more than one payment, for example after a failed attempt. | PAYMENTS is one-to-many from RESERVATIONS |
| BR-05 | A customer has at most one wallet, and its balance cannot be negative. | Unique index on `topup_wallets.user_id`; CHECK `balance >= 0` |
| BR-06 | A customer's reward balance is the sum of their ledger points. | `RewardService` always sums the ledger; CHECK on the sign of each entry type |
| BR-07 | An aircraft belongs to one owner and is based at one airport. | Required foreign keys `owner_id` and `home_airport_id` |

Added:

| ID | Rule | Enforced by |
|---|---|---|
| BR-08 | An aircraft can't have two active (pending or confirmed) bookings whose block windows overlap. The window runs from 60 minutes before departure to 60 minutes after the last arrival. | `ReservationService.FindConflictAsync`; exclusion constraint `ex_reservations_no_double_booking` |
| BR-09 | An unpaid booking holds the aircraft for 30 minutes, then is cancelled automatically. | Background job every 60 seconds |
| BR-10 | An aircraft can be booked only if it is active, its operator is verified and active, and it has at least one active pilot with an unexpired licence. | `AircraftRules.Bookable` |
| BR-11 | Planes can't use heliports, and a trip can't be longer than the aircraft's range. | `ReservationService`, search |
| BR-12 | Customers book at least 2 hours and at most 365 days ahead. A round trip returns after the flight time plus turnaround, and within 30 days. | `ReservationService` |
| BR-13 | Fare: billable hours per leg (flight time plus 15 minutes of taxi, rounded up to 0.1 hour, minimum 1 hour) × legs × hourly rate. Add insurance if chosen, take off the membership discount on the base fare, then any points (at most the active rule's share of the fare). | `PricingService` |
| BR-14 | A customer who cancels 48 hours or more before departure gets a full refund, and 24 to 48 hours before gets 50%. Within 24 hours, online cancellation is closed. If the operator or FLYNX cancels, the customer always gets a full refund. Redeemed points come back in the same proportion. | `ReservationService.PreviewCancellation` |
| BR-15 | A confirmed booking is marked flown automatically 2 hours after its block window ends (3 hours after the last arrival with the default settings), and that is when points are earned. The operator or an admin can mark it flown sooner, once the last leg has departed. | Background job, `ReservationService.CompleteAsync` |
| BR-16 | FLYNX keeps 10% of booking revenue as commission. | `Booking:CommissionPercent` in `appsettings.json` |
| BR-17 | Exactly one reward rule is active at a time. At least one free membership tier stays on sale. | Filtered unique index on `reward_rules.is_active`; `SubscriptionTiersController` |
| BR-18 | Earned points expire after the active rule's number of months (0 means never). Expired points are written to the ledger as EXPIRED. | `RewardService.ExpirePointsAsync` |

All times are stored in UTC and shown in Philippine time (UTC+8). The numbers in BR-08 to BR-16 are settings in the `Booking` section of `appsettings.json`.

## 1.5 Open items still to confirm

- A real payment gateway and its fees, to replace the sandbox.
- A real live flight data source, if one can be licensed.
- Hosting, a domain and HTTPS for a public deployment.
