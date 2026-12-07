# 5. Demo script and module guide

The project rubric gives 10 points for the live demo ("runs reliably with realistic sample data; the group explains how the UI connects to the C# controller and the database"). The individual rubric grades each member on explaining their own views, controllers and models, and on finding their code when asked. This page covers both.

## 5.1 Before the presentation

- [ ] Start the API (`dotnet run` in `backend/Flynx.Api`). Open `http://localhost:5080/`: "Database online" and "Migrations up to date".
- [ ] Use the frontend's production build, which is faster than `npm run dev`: `npm run build`, then `npm start` in `frontend/`.
- [ ] Open three browser windows, each signed in to one portal: an ordinary window for the customer (`customer@flynx.test`), a private window for the operator (`owner@flynx.test`) and a second browser for the admin (`admin@flynx.test`). Use the group's demo password (setup guide, 4.5).
- [ ] In the admin portal, open **Live flights**. If nothing is in the air, press **Start a demo flight**.
- [ ] Open the code in the editor, with each member's files from 5.3 in tabs.
- [ ] Record a backup video of the run-through in case the network fails.
- [ ] Zoom the browser to 125% so the room can read it.

## 5.2 Running order (about 12 minutes)

| Time | Who | What to show | What to say |
|---|---|---|---|
| 0:00 | Jekk | Home page | FLYNX charters a whole jet, turboprop or helicopter between Philippine airports and heliports. Three portals: customers book, operators list aircraft, FLYNX staff run it. |
| 1:00 | Luis | Customer: search Manila to Cebu for 4 passengers, open the Phenom 300E, **Choose** | Search only shows aircraft that are free at that time, near enough and big enough. The price comes from distance, cruise speed and hourly rate. |
| 2:00 | Luis | Booking page: blank the passenger name, press **Reserve and continue to payment** | The error comes from `[Required]` on the request class. Then fill it in and reserve: the aircraft is held for 30 minutes. |
| 3:00 | Jared | Pay with `4000 0000 0000 0002` (declined), then `4242 4242 4242 4242` | Every attempt is saved in PAYMENTS, so a booking can have several (BR-04). It's confirmed only once paid (FR-22). |
| 4:00 | Jared | **View e-ticket**, then the wallet and points pages | Booking reference, QR code, points from past flights. |
| 4:30 | Shawn | **My trips**, then the flight in the air | The map refreshes every 15 seconds from LIVE_FLIGHT_DATA. |
| 5:00 | Shawn | Operator: **Live flights**, **Post a position report** with status Delayed | A manual report overrides the simulator for 15 minutes. The customer's page shows it. |
| 6:00 | Rence | Operator: **Crew**, add a pilot without a licence number (error), add a cabin crew member, edit, remove | BR-03: pilots need a licence, checked by the request class and by a database CHECK constraint. |
| 7:00 | Luis | Operator: **Aircraft**, open one, change the hourly rate, save | The listing price changes for new bookings only. Old bookings keep the price they were sold at. |
| 7:30 | Min | Admin: **Operators**, review Carmela Lim (pending): reject without a note (error), then verify | Only verified operators' aircraft can be booked (FR-35). |
| 8:30 | Jekk | Admin: **Customers and staff**, add an account with blank fields (errors), then add, edit and delete it | Admins can't sign up. They're added here and linked on first sign-in. |
| 9:30 | Lynx | Admin: **Airports**, the full create, validation, edit and delete cycle with a test helipad | Then explain the request path with the code (5.3, Airports). |
| 11:00 | Lynx | API status page `http://localhost:5080/` | Rendered by `HomeController` and a Razor view; the row counts come straight from the database through `AppDbContext`. |
| 11:30 | Jared | Admin dashboard and **Reports** (Download CSV) | Revenue after refunds, FLYNX's 10% commission, routes and fleet use. |

## 5.3 Module guide

The Master File splits the work like this: Lynx (airports), Jekk (users), Min (owners), Jared (payments), Rence (crew members), Shawn (live flight) and Luis (reservations and aircraft). The split was made before the three newer tables were added, so this guide puts membership tiers, wallets and points under Payments. It also gives the audit log to Users, the dashboard and reports to Payments, and the API status page to Airports. Move them if the team prefers.

Each module follows the same path: **Next.js page → API controller → AppDbContext (or a service that uses it) → PostgreSQL table.**

### Airports (Lynx)

| Layer | File |
|---|---|
| View | `frontend/src/app/admin/(portal)/airports/page.tsx` (list, add, edit and delete dialogs) |
| Controller | `backend/Flynx.Api/Controllers/AirportsController.cs` (`List`, `Get`, `Create`, `Update`, `Delete`) |
| Model | `backend/Flynx.Api/Models/Airport.cs` |
| Validation | `backend/Flynx.Api/Dtos/AirportDtos.cs` (`AirportUpsertRequest`) |
| Table | `airports` |
| Status page | `backend/Flynx.Api/Controllers/HomeController.cs`, `backend/Flynx.Api/Views/Home/Index.cshtml`, `backend/Flynx.Api/Views/Shared/_Layout.cshtml` |

Walk through **Create** as in [section 3.3](03-architecture.md#33-one-request-from-start-to-finish-an-admin-adds-an-airport).

Likely questions:

- *Can you delete Manila (MNL)?* No. Aircraft are based there and bookings use it. `Delete` checks first, and the foreign keys use `Restrict`. The message suggests unticking "Customers can fly here" instead.
- *Why store coordinates?* The distance between two airports gives the flight time, the fare and the map.
- *What stops two airports having the same code?* The controller checks first, and there's a unique index on `code`.
- *Why is there a Razor view if the pages are in Next.js?* The status page is the backend's own MVC view. `HomeController` counts the rows in every table through `AppDbContext`, fills a `StatusViewModel`, and `Index.cshtml` renders it. It shows the API is connected to the database without needing the frontend.

### Users (Jekk)

| Layer | File |
|---|---|
| Views | `frontend/src/app/admin/(portal)/users/page.tsx`; customer profile `frontend/src/app/(site)/(customer)/profile/page.tsx`; sign-in `frontend/src/components/auth-forms.tsx`; audit log `frontend/src/app/admin/(portal)/audit-logs/page.tsx` |
| Controllers | `UsersController.cs` (admin CRUD), `AccountController.cs` (sign-in, registration, profile), `AuditLogsController.cs` (audit log, read only) |
| Models | `Models/User.cs`, `Models/AuditLog.cs` |
| Service | `Services/AuditService.cs` (adds an audit entry for each change) |
| Validation | `Dtos/UserDtos.cs`, `Dtos/AccountDtos.cs` |
| Sign-in | `Auth/SupabaseJwtSetup.cs`, `Auth/AppUserClaimsTransformation.cs` |
| Tables | `users`, `audit_logs` |

Likely questions:

- *Where are passwords stored?* Not in FLYNX. Supabase Auth keeps them hashed. `users.auth_user_id` links to the Supabase account.
- *How does an admin-created account get connected?* On first sign-in, `GET /api/account/me` finds the `users` row with the same verified email and saves the Supabase id into it.
- *Why can't you delete a customer who has bookings?* Bookings and payments must be kept for the records. Deactivate the account instead, which blocks sign-in.
- *Can an admin edit or delete audit entries?* No. `AuditLogsController` only has `GET` actions. `AuditService.Log` adds the entry to the `DbContext`, and the same `SaveChangesAsync` call saves it with the change it describes, so both are saved or neither is.

### Owners (Min)

| Layer | File |
|---|---|
| Views | `frontend/src/app/admin/(portal)/owners/page.tsx` (list, verify, edit); operator sign-up `frontend/src/app/owner/(auth)/register/page.tsx`; `frontend/src/app/owner/(portal)/profile/page.tsx` |
| Controller | `OwnersController.cs` (`List`, `Create`, `Update`, `Verify`, `Delete`, `me/dashboard`) |
| Model | `Models/Owner.cs` (one-to-one with `User`) |
| Validation | `Dtos/OwnerDtos.cs` |
| Table | `owners` |

Likely questions:

- *Why is OWNERS separate from USERS?* The Master File stored name, email and phone twice. Now `users` holds the person and `owners` only the operator details: licence, company, verification (3NF).
- *What changes when an operator is suspended?* Their aircraft stop appearing in search and can't be booked (BR-10).
- *Can an operator with aircraft be deleted?* No. Remove or reassign the aircraft first, or suspend the operator.

### Aircraft and reservations (Luis)

| Layer | File |
|---|---|
| Views | Fleet: `frontend/src/components/portal/aircraft-table.tsx`, `aircraft-form.tsx`, `aircraft-editor.tsx`. Booking: `frontend/src/app/(site)/search/page.tsx`, `frontend/src/app/(site)/(customer)/book/page.tsx`, `frontend/src/app/(site)/(customer)/trips/`. Admin and operator bookings: `frontend/src/components/portal/reservations-table.tsx`, `reservation-console.tsx` |
| Controllers | `AircraftController.cs`, `ReservationsController.cs` |
| Services | `Services/ReservationService.cs` (booking rules), `Services/PricingService.cs` (fares), `Services/AircraftService.cs` (bookability) |
| Models | `Models/Aircraft.cs`, `Models/Reservation.cs`, `Models/ReservationPassenger.cs` |
| Validation | `Dtos/AircraftDtos.cs`, `Dtos/ReservationDtos.cs` |
| Tables | `aircraft`, `reservations`, `reservation_passengers` |

Likely questions:

- *How do you stop double booking?* Each booking blocks the aircraft from 60 minutes before departure to 60 minutes after the last arrival. `FindConflictAsync` rejects overlaps, the booking runs in a transaction, and a PostgreSQL exclusion constraint rejects overlaps even if two requests arrive at the same moment.
- *What if someone books 9 passengers on an 8-seat jet?* The booking is refused with "seats up to 8 passengers" under the passenger field (BR-01).
- *What happens if nobody pays?* After 30 minutes a background job cancels the booking and frees the aircraft (BR-09).
- *Why can't an aircraft with bookings be deleted?* The booking history must be kept. Set the status to Inactive instead.

### Crew members (Rence)

| Layer | File |
|---|---|
| View | `frontend/src/components/portal/crew-manager.tsx` (used by `/owner/crew` and `/admin/crew`) |
| Controller | `CrewMembersController.cs` |
| Model | `Models/CrewMember.cs` |
| Validation | `Dtos/CrewDtos.cs` |
| Table | `crew_members` |

Likely questions:

- *Where is "a pilot needs a licence" enforced?* In `CrewDtos.cs` (validation message) and in the CHECK constraint `ck_crew_members_pilot_license` in `AppDbContext`.
- *What if the only pilot's licence expires?* The aircraft can't be booked until a pilot with a valid licence is on the roster (BR-10). The operator dashboard warns 30 days before.
- *Can an operator edit another operator's crew?* No. The controller only loads crew on the signed-in operator's own aircraft.

### Payments, wallet, membership and points (Jared)

| Layer | File |
|---|---|
| Views | `frontend/src/components/payment-form.tsx`; customer pages `trips/[id]/pay`, `wallet`, `membership`, `rewards`; admin pages `payments`, `wallets`, `tiers`, `reward-rules`, `rewards`; admin dashboard `admin/(portal)/page.tsx` and `reports` |
| Controllers | `PaymentsController.cs`, `WalletsController.cs`, `SubscriptionTiersController.cs`, `RewardsController.cs`, `RewardRulesController.cs`, `ReportsController.cs` (dashboard, reports, CSV) |
| Services | `PaymentService.cs`, `PaymentGateway.cs` (sandbox), `WalletService.cs`, `MembershipService.cs`, `RewardService.cs`, `ReportService.cs` |
| Models | `Payment.cs`, `TopupWallet.cs`, `WalletTransaction.cs`, `SubscriptionTier.cs`, `Reward.cs`, `RewardRule.cs` |
| Tables | `payments`, `topup_wallets`, `wallet_transactions`, `subscription_tiers`, `rewards`, `reward_rules` |

Likely questions:

- *Is the card number saved?* No. Only the brand and last 4 digits, such as "VISA •••• 4242".
- *Can the wallet go negative?* No. `WalletService` checks the balance inside a transaction, and the CHECK constraint `balance >= 0` backs it up (BR-05).
- *How is the points balance computed?* It's the sum of the ledger (BR-06). Nothing stores a running total that could drift.
- *What happens when an admin refunds a wallet top-up that was already spent?* It's refused, because taking the money back would make the balance negative.
- *How is FLYNX's commission worked out?* 10% of booking revenue after refunds (BR-16). The percentage is the `Booking:CommissionPercent` setting in `appsettings.json`.

### Live flight (Shawn)

| Layer | File |
|---|---|
| Views | Customer map `frontend/src/components/live-map.tsx`; operator and admin `frontend/src/components/portal/live-manager.tsx` |
| Controller | `LiveFlightsController.cs` |
| Service | `Services/LiveFlightService.cs`; the timer in `Background/BackgroundJobs.cs` |
| Model | `Models/LiveFlightData.cs` |
| Table | `live_flight_data` |

Likely questions:

- *Where do positions come from?* The Master File planned the Kayak API but left its access unconfirmed. FLYNX's simulator moves each flight in the air along the great-circle route and saves a position every 30 seconds. Operators and admins can post manual reports, which override it for 15 minutes. The `source` column leaves room for a real feed.
- *Who can see a flight's position?* The customer who booked it, the aircraft's operator, and admins.

## 5.4 If something goes wrong during the demo

| Problem | Quick fix |
|---|---|
| Every page shows an error | The API stopped. Run `dotnet run` again in `backend/Flynx.Api`. |
| No flight in the air | Admin, **Live flights**, **Start a demo flight**. |
| Search finds nothing | Pick a date at least 2 hours ahead, and Manila or Cebu as the departure airport. |
| The network is down | Play the backup video, then explain the code from the editor. |
