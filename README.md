# FLYNX: aircraft charter reservations

FLYNX lets customers charter a whole jet, turboprop or helicopter between Philippine airports and heliports. Aircraft operators list their fleet and crew, and FLYNX staff run bookings, payments and reports from an admin portal.

ICS2609 Applications Development and Emerging Technologies 2, 3ISC Group 3 (EMEL Co.), University of Santo Tomas.

![FLYNX home page](docs/screenshots/01-home.png)

## Three portals

| Portal | For | Sign in at | What they do |
|---|---|---|---|
| Customer site | Passengers | `/login` | Search, book a whole aircraft, pay, get an e-ticket, follow the flight live, use a wallet, points and membership |
| Operator portal | Aircraft owners | `/owner/login` | List aircraft, manage crew, see bookings for their aircraft, report positions, see earnings |
| Admin portal | FLYNX staff | `/admin/login` | Manage accounts, operators, airports, aircraft, crew, bookings, payments, wallets, tiers and points; dashboard, reports and audit log |

## Built with

- **Frontend**: Next.js 16 with TypeScript, React 19 and Tailwind CSS 4, in [`frontend/`](frontend/).
- **Backend**: ASP.NET Core on .NET 10 in C#, with Entity Framework Core 10 Code-First and migrations, in [`backend/Flynx.Api/`](backend/Flynx.Api/). It keeps the MVC folders: `Models/`, `Views/` and `Controllers/`.
- **Database and sign-in**: Supabase, which provides PostgreSQL and Supabase Auth (Google, or email and password). FLYNX's own tables store no passwords: Supabase Auth keeps them.

A request goes from the Next.js page to an ASP.NET Core controller, through `AppDbContext`, to PostgreSQL, and back as JSON. [Section 3](docs/03-architecture.md) walks through one request line by line.

## Run it

You need the .NET 10 SDK, Node.js 20.9 or newer, and a Supabase project. The [setup guide](docs/04-setup.md) has every step, including where to find each Supabase value.

```bash
# 1. Backend: http://localhost:5080
cd backend/Flynx.Api
cp appsettings.Local.example.json appsettings.Local.json   # paste your Supabase values
dotnet run                                                 # creates the tables and loads demo data

# 2. Frontend: http://localhost:3000 (in a second terminal)
cd frontend
cp .env.local.example .env.local                           # Supabase URL and publishable key
npm install
npm run dev
```

`appsettings.Local.json` and `.env.local` are git-ignored, so your keys stay on your computer.

## Demo accounts

They all share one password, which the group keeps private: the repository is public, so it is never written here. The API creates these logins when `Supabase:SecretKey` and `Seed:DemoPassword` are set (see the [setup guide](docs/04-setup.md#45-sign-in)).

| Role | Email |
|---|---|
| Customer | `customer@flynx.test` |
| Operator | `owner@flynx.test` |
| Admin | `admin@flynx.test` |

More demo people are listed in the [setup guide](docs/04-setup.md#45-sign-in). Test card for payments: `4242 4242 4242 4242`, any future expiry date and any 3-digit CVC.

## Modules

The split follows the Master File. Parts added later sit with the closest module: membership tiers, wallets, points, the dashboard and reports with Payments, the audit log with Users, and the API status page with Airports.

| Module | Member | Tables | Controllers |
|---|---|---|---|
| Airports | Lynx | `airports` | `AirportsController`, `HomeController` (status page) |
| Users | Jekk | `users`, `audit_logs` | `UsersController`, `AccountController`, `AuditLogsController` |
| Owners | Min | `owners` | `OwnersController` |
| Payments | Jared | `payments`, `topup_wallets`, `wallet_transactions`, `subscription_tiers`, `rewards`, `reward_rules` | `PaymentsController`, `WalletsController`, `SubscriptionTiersController`, `RewardsController`, `RewardRulesController`, `ReportsController` |
| Crew members | Rence | `crew_members` | `CrewMembersController` |
| Live flight | Shawn | `live_flight_data` | `LiveFlightsController` |
| Reservations and aircraft | Luis | `reservations`, `reservation_passengers`, `aircraft` | `ReservationsController`, `AircraftController` |

[Section 5](docs/05-demo-script.md#53-module-guide) lists each module's files and the questions to prepare for.

## Documentation

1. [Requirements and gap analysis](docs/01-requirements.md): FR-01 to FR-42, the business rules, and what was corrected in the Master File
2. [Database design](docs/02-database.md): ERD, relationships, data dictionary, constraints, sample data
3. [Architecture and code walkthrough](docs/03-architecture.md): UI to controller to DbContext to database, connection string, `AppDbContext`, a complete controller method, API routes
4. [Setup guide](docs/04-setup.md): Supabase, Google sign-in, running locally, troubleshooting
5. [Demo script and module guide](docs/05-demo-script.md): the presentation running order and each member's code
6. [User guide and screenshots](docs/06-user-guide.md): every screen, including create, validation, update and delete

## Folders

```
backend/
  Flynx.sln
  Flynx.Api/
    Controllers/     one controller per module, plus HomeController (Razor status page)
    Models/          one class per table, with Data Annotations
    Views/           Razor status page at http://localhost:5080/
    Data/            AppDbContext, migrations, demo data
    Dtos/            request and response classes with validation messages
    Services/        pricing, booking, payment, wallet, points, live flight and report rules
    Validation/      custom validation attributes and Philippine time helpers
    Auth/            Supabase token checks and roles
    Background/      timed jobs: payment holds, completed flights, simulated positions
    Common/          error responses, paging, booking references, distance maths
frontend/
  src/app/           pages: (site) customer site, owner/ operator portal, admin/ admin portal
  src/components/    shared UI: forms, tables, maps, charts
  src/lib/           API client, Supabase client, formatting, types
docs/                documentation and screenshots
```
