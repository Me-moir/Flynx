# 3. System architecture and code walkthrough

## 3.1 The pieces

```mermaid
flowchart LR
    subgraph Browser
        UI["Next.js pages<br/>customer, operator and admin portals"]
    end
    subgraph Supabase
        AUTH["Supabase Auth<br/>Google and email sign-in"]
        DB[("PostgreSQL<br/>15 FLYNX tables")]
    end
    subgraph API["ASP.NET Core API (C#)"]
        C["Controllers<br/>one per module"]
        S["Services<br/>business rules"]
        CTX["AppDbContext<br/>EF Core"]
        JOBS["Background jobs<br/>holds, completion, live positions"]
        PAY["Sandbox payment gateway"]
    end
    SMTP["SMTP server<br/>optional"]

    UI -- "1. sign in" --> AUTH
    AUTH -- "access token" --> UI
    UI -- "2. JSON over HTTPS<br/>Authorization: Bearer token" --> C
    C -- "checks the token's signature" --> AUTH
    C --> S --> CTX
    C --> CTX
    S --> PAY
    S --> SMTP
    JOBS --> S
    CTX -- "SQL through Npgsql" --> DB
```

| Part | Technology | Folder |
|---|---|---|
| User interface | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 | `frontend/` |
| API | ASP.NET Core on .NET 10, C# | `backend/Flynx.Api/` |
| Data access | Entity Framework Core 10 Code-First, Npgsql provider | `backend/Flynx.Api/Data/` |
| Database | PostgreSQL on Supabase | Supabase project |
| Sign-in | Supabase Auth (Google, or email and password) | Supabase project |
| Payments | Sandbox gateway inside the API (no real money) | `backend/Flynx.Api/Services/PaymentGateway.cs` |
| Email | Any SMTP server, optional. Without one, emails are written to the API log. | `backend/Flynx.Api/Services/NotificationService.cs` |

## 3.2 Where Models, Views and Controllers are

The course asks for an MVC project with Models, Views and Controllers folders. The project brief also asks for a Next.js TypeScript frontend. FLYNX does both:

- **Models**: `backend/Flynx.Api/Models/`. One C# class per table, with Data Annotations such as `[Required]`, `[MaxLength]` and `[Range]`.
- **Controllers**: `backend/Flynx.Api/Controllers/`. One controller per module. They receive the request, validate it, use `AppDbContext` (directly or through a service) and return the result.
- **Views**: the screens people use are Next.js pages in `frontend/src/app/`. Instead of returning HTML, the API controllers return JSON, and the Next.js page draws it. The backend also keeps a classic Razor view, `backend/Flynx.Api/Views/Home/Index.cshtml`, rendered by `HomeController`. It is the status page at `http://localhost:5080/`, which lists every table with its live row count.

The flow is the same as server-rendered MVC: **UI → Controller → DbContext → Database**, and back.

Other backend folders:

| Folder | What's in it |
|---|---|
| `Data/` | `AppDbContext` (tables, relationships, constraints), migrations, demo data (`DbSeeder`) |
| `Dtos/` | Request and response classes. Request classes carry the Data Annotations with the error messages people see. |
| `Services/` | Rules shared by several controllers: pricing, reservations, payments, wallet, points, live flights, reports, audit log, email |
| `Auth/` | Checks Supabase tokens and adds the FLYNX role to the signed-in user |
| `Background/` | Jobs that run every 30 to 60 seconds: expire unpaid holds, mark flights as flown, move simulated flights |
| `Common/` | Error handling: turns exceptions into clean JSON errors |
| `Validation/` | Custom attributes such as `[MinimumAge(18)]` |
| `Views/` | The Razor status page |

## 3.3 One request from start to finish: an admin adds an airport

This is the Airports module (Lynx). Screenshots of each step are in the [user guide](06-user-guide.md#admin-portal).

**1. The view.** `frontend/src/app/admin/(portal)/airports/page.tsx` shows the form. When the admin presses **Add airport**, the page sends the values as JSON. Blank fields are sent as `null` so the server's validation can catch them:

```tsx
const body = {
  code: v.code.trim().toUpperCase() || null,
  name: v.name.trim() || null,
  city: v.city.trim() || null,
  country: v.country.trim() || null,
  type: v.type || null,
  latitude: num(v.latitude),
  longitude: num(v.longitude),
  isActive: v.isActive,
};
const saved = existing
  ? await api.put<Airport>(`/api/airports/${existing.id}`, body)
  : await api.post<Airport>("/api/airports", body);
```

`api.post` (`frontend/src/lib/api.ts`) adds the signed-in user's Supabase token as `Authorization: Bearer ...`.

**2. Routing and security.** ASP.NET Core sends `POST /api/airports` to `AirportsController.Create`. `[Authorize(Roles = Roles.Admin)]` refuses anyone who isn't an administrator: `AppUserClaimsTransformation` looks the token's user up in `users` and adds their role.

**3. Validation with Data Annotations.** Because the controller has `[ApiController]`, ASP.NET Core checks `AirportUpsertRequest` before `Create` runs. If a required field is blank or a number is out of range, the API answers `400 Bad Request` with one message per field. The page shows each message under its field, as in [screenshot 20](screenshots/20-admin-airport-validation.png).

```csharp
public class AirportUpsertRequest
{
    [Required(ErrorMessage = "Airport code is required.")]
    [StringLength(4, MinimumLength = 3, ErrorMessage = "Code must be 3 (IATA) or 4 (ICAO) characters.")]
    [RegularExpression("^[A-Za-z0-9]+$", ErrorMessage = "Code can only contain letters and numbers.")]
    public string? Code { get; set; }

    [Required(ErrorMessage = "Airport name is required.")]
    [StringLength(150, ErrorMessage = "Must be at most {1} characters.")]
    public string? Name { get; set; }

    // City, Country and Type work the same way.

    [Required(ErrorMessage = "Latitude is required.")]
    [Range(-90, 90, ErrorMessage = "Latitude must be between -90 and 90.")]
    public decimal? Latitude { get; set; }

    [Required(ErrorMessage = "Longitude is required.")]
    [Range(-180, 180, ErrorMessage = "Longitude must be between -180 and 180.")]
    public decimal? Longitude { get; set; }

    public bool IsActive { get; set; } = true;
}
```

**4. The controller method.** This is the complete method (`backend/Flynx.Api/Controllers/AirportsController.cs`):

```csharp
[HttpPost]
[Authorize(Roles = Roles.Admin)]
public async Task<ActionResult<AirportDto>> Create(AirportUpsertRequest req, CancellationToken ct)
{
    // A rule Data Annotations can't check: the code must not be taken already.
    var code = req.Code!.Trim().ToUpperInvariant();
    if (await db.Airports.AnyAsync(a => a.Code == code, ct))
        throw new FieldValidationException("code", $"An airport with code {code} already exists.");

    // Build the entity and add it to the DbContext.
    var airport = new Airport { Id = Guid.NewGuid() };
    Apply(airport, req, code);
    db.Airports.Add(airport);
    audit.Log("AIRPORT_CREATED", nameof(Airport), airport.Id, new { airport.Code, airport.Name });

    // EF Core writes the airport and the audit entry in one transaction.
    await db.SaveChangesAsync(ct);
    return CreatedAtAction(nameof(Get), new { id = airport.Id }, await LoadAsync(airport.Id, ct));
}
```

`db` is the `AppDbContext`, which ASP.NET Core passes into the controller's constructor (dependency injection): `public class AirportsController(AppDbContext db, AuditService audit)`.

**5. DbContext to database.** `db.Airports.Add(...)` only marks the object as new. `SaveChangesAsync` fills in `created_at`, then EF Core sends SQL like this to PostgreSQL:

```sql
INSERT INTO airports (id, city, code, country, created_at, is_active, latitude, longitude, name, type)
VALUES (@p0, @p1, @p2, @p3, @p4, @p5, @p6, @p7, @p8, @p9);
INSERT INTO audit_logs (id, action, created_at, details, entity_id, entity_type, ip_address, user_id)
VALUES (@p10, @p11, @p12, @p13, @p14, @p15, @p16, @p17);
```

The values are sent as parameters, never pasted into the SQL text, so SQL injection isn't possible.

**6. Back to the view.** The API answers `201 Created` with the new airport as JSON. The page closes the form, shows "QCHP added." and reloads the list with `GET /api/airports`. That runs `db.Airports.AsNoTracking().Where(...).OrderBy(...)`, which EF Core turns into a `SELECT`.

Update (`PUT /api/airports/{id}`) and delete (`DELETE /api/airports/{id}`) follow the same path. Delete first checks that no aircraft is based at the airport and no booking uses it. If one does, the API refuses with a clear message and suggests hiding the airport instead.

## 3.4 Key code

### Connection string (`appsettings.json`, password masked)

Real values go in `backend/Flynx.Api/appsettings.Local.json`, which git ignores. `appsettings.json` only holds placeholders:

```json
"ConnectionStrings": {
  "DefaultConnection": "Host=aws-0-ap-southeast-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.YOUR-PROJECT-REF;Password=********;SSL Mode=Require;Maximum Pool Size=10"
}
```

It uses Supabase's **session pooler** (port 5432), which works on networks without IPv6. `Maximum Pool Size=10` keeps the API well within the connection limit of a free Supabase project.

`Program.cs` registers the context:

```csharp
builder.Services.AddDbContext<AppDbContext>(options => options
    .UseNpgsql(connectionString)
    .UseSnakeCaseNamingConvention());
```

### `AppDbContext.cs` (excerpt)

The full file is `backend/Flynx.Api/Data/AppDbContext.cs`.

```csharp
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users { get; set; } = null!;
    public DbSet<Owner> Owners { get; set; } = null!;
    public DbSet<Airport> Airports { get; set; } = null!;
    public DbSet<Aircraft> Aircraft { get; set; } = null!;
    public DbSet<CrewMember> CrewMembers { get; set; } = null!;
    public DbSet<Reservation> Reservations { get; set; } = null!;
    public DbSet<ReservationPassenger> ReservationPassengers { get; set; } = null!;
    public DbSet<Payment> Payments { get; set; } = null!;
    public DbSet<LiveFlightData> LiveFlightData { get; set; } = null!;
    public DbSet<SubscriptionTier> SubscriptionTiers { get; set; } = null!;
    public DbSet<TopupWallet> TopupWallets { get; set; } = null!;
    public DbSet<WalletTransaction> WalletTransactions { get; set; } = null!;
    public DbSet<Reward> Rewards { get; set; } = null!;
    public DbSet<RewardRule> RewardRules { get; set; } = null!;
    public DbSet<AuditLog> AuditLogs { get; set; } = null!;

    protected override void OnModelCreating(ModelBuilder mb)
    {
        // AIRCRAFT: belongs to one owner and is based at one airport (BR-07)
        mb.Entity<Aircraft>(e =>
        {
            e.HasIndex(a => a.RegistrationNo).IsUnique();
            e.HasOne(a => a.Owner).WithMany(o => o.Aircraft)
                .HasForeignKey(a => a.OwnerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(a => a.HomeAirport).WithMany(ap => ap.BasedAircraft)
                .HasForeignKey(a => a.HomeAirportId).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("ck_aircraft_seat_capacity", "seat_capacity BETWEEN 1 AND 50"));
        });

        // RESERVATIONS: two foreign keys to AIRPORTS, which must differ (BR-02)
        mb.Entity<Reservation>(e =>
        {
            e.HasIndex(r => r.BookingRef).IsUnique();
            e.HasOne(r => r.OriginAirport).WithMany()
                .HasForeignKey(r => r.OriginAirportId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(r => r.DestAirport).WithMany()
                .HasForeignKey(r => r.DestAirportId).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("ck_reservations_different_airports",
                "origin_airport_id <> dest_airport_id"));
        });

        // ... the other 13 tables are configured the same way.
    }

    // Stamps CreatedAt and UpdatedAt on every save.
    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default) { ... }
}
```

### Migrations

| Migration | What it does |
|---|---|
| `20261206133825_InitialCreate` | Creates the 15 tables, keys, indexes and CHECK constraints from the model |
| `20261206133853_BookingSafeguards` | Adds the no-double-booking exclusion constraint and switches on row level security |

With the setting `Seed:AutoMigrate` (on by default), the API applies pending migrations when it starts. They can also be applied by hand, as the course notes show:

- Visual Studio, Package Manager Console: `Update-Database`
- Terminal, in `backend/`: `dotnet tool restore`, then `dotnet ef database update --project Flynx.Api`

After changing a model class, add a migration with `Add-Migration <Name>`, or `dotnet ef migrations add <Name> --project Flynx.Api --output-dir Data/Migrations`.

## 3.5 Sign-in and roles

1. The page signs in with Supabase Auth (`frontend/src/lib/supabase.ts`), with Google or with email and password. Supabase returns a signed access token (a JWT).
2. Every API request carries the token. `Auth/SupabaseJwtSetup.cs` checks its signature with the project's public keys (or the legacy JWT secret), its issuer, its audience (`authenticated`) and its expiry.
3. `Auth/AppUserClaimsTransformation.cs` finds the matching row in `users` and adds the FLYNX user id and role (CUSTOMER, OWNER or ADMIN). A deactivated user gets no role.
4. Controllers use `[Authorize(Roles = ...)]`. Services also limit what each person sees: operators only get their own aircraft and bookings, and customers only their own trips.
5. The first time someone signs in, `GET /api/account/me` links their Supabase account to their `users` row by matching the verified email. This is how accounts an admin created get connected. A new person finishes their profile at `/onboarding` (customers) or `/owner/register` (operators).

## 3.6 How errors reach the screen

| Where it's caught | Example | What the person sees |
|---|---|---|
| Data Annotations on the request class | Blank airport name | The message under the field |
| Rules in a controller or service (`FieldValidationException`) | Code already taken, or more passengers than seats | The message under the field |
| Rules about the current state (`ConflictException`) | The aircraft is already booked at that time | A message at the top of the form |
| Database constraints | A duplicate or impossible value that got past everything else | A plain message, never a crash page (`Common/GlobalExceptionHandler.cs`) |

Every error comes back in the same JSON shape (RFC 7807 problem details), with field names in camelCase to match the form fields.

## 3.7 API routes

The interactive reference is at `http://localhost:5080/scalar` while the API runs. "Anyone" means no sign-in is needed.

| Module | Method and route | Who | Purpose |
|---|---|---|---|
| Account | `GET /api/account/me` | Signed in | Who am I; links the account on first sign-in |
| | `POST /api/account/register/customer` | Signed in | Finish a customer profile |
| | `POST /api/account/register/owner` | Signed in | Register as an operator |
| | `PUT /api/account/profile` | Signed in | Edit own profile |
| Users | `GET, POST /api/users`; `GET, PUT, DELETE /api/users/{id}` | Admin | Manage customer and staff accounts |
| Owners | `GET, POST /api/owners`; `PUT, DELETE /api/owners/{id}` | Admin | Manage operators |
| | `POST /api/owners/{id}/verify` | Admin | Verify, reject or suspend |
| | `GET /api/owners/{id}` | Owner, admin | Operator details |
| | `GET /api/owners/me/dashboard` | Owner | Operator dashboard |
| Airports | `GET /api/airports`, `GET /api/airports/{id}` | Anyone | List and details |
| | `POST /api/airports`; `PUT, DELETE /api/airports/{id}` | Admin | Manage airports |
| Aircraft | `GET /api/aircraft`, `/featured`, `/search`, `/{id}` | Anyone | Catalogue, search with prices, details |
| | `GET /api/aircraft/manage`; `POST /api/aircraft`; `PUT, DELETE /api/aircraft/{id}` | Owner, admin | Manage the fleet |
| Crew | `GET, POST /api/crew-members`; `GET, PUT, DELETE /api/crew-members/{id}` | Owner, admin | Manage crew |
| Reservations | `POST /api/reservations/quote` | Anyone | Price a trip |
| | `POST /api/reservations` | Customer, admin | Book |
| | `GET /api/reservations/mine` | Customer | My trips |
| | `GET /api/reservations` | Owner, admin | Bookings list |
| | `GET /api/reservations/{id}`, `/{id}/cancellation-preview`, `/{id}/ticket` | Signed in, own bookings | Details, refund preview, e-ticket |
| | `POST /api/reservations/{id}/cancel` | Signed in, own bookings | Cancel |
| | `PUT /api/reservations/{id}/details` | Customer, admin | Edit passengers and requests |
| | `PUT /api/reservations/{id}` | Owner, admin | Reschedule (same fare; the new time must be free) |
| | `POST /api/reservations/{id}/complete` | Owner, admin | Mark as flown |
| | `GET /api/reservations/verify/{bookingRef}` | Anyone | Check an e-ticket |
| | `DELETE /api/reservations/{id}` | Admin | Delete |
| Payments | `GET /api/payments/sandbox-info` | Anyone | Test cards |
| | `POST /api/payments/checkout` | Customer | Pay for a booking, a top-up or a membership |
| | `GET /api/payments/mine` | Customer | My payments |
| | `GET /api/payments` | Admin | All payments |
| | `GET /api/payments/{id}` | Signed in, own payments | Payment details |
| | `PUT /api/payments/{id}/status`, `POST /api/payments/{id}/refund`, `DELETE /api/payments/{id}` | Admin | Settle, refund, delete a failed attempt |
| Wallets | `GET /api/wallets/mine` | Customer | Balance and history |
| | `GET /api/wallets`, `GET /api/wallets/{id}`, `POST /api/wallets/{id}/adjust` | Admin | Balances and corrections |
| Membership | `GET /api/subscription-tiers`, `/{id}` | Anyone | Tiers on sale |
| | `GET /api/subscription-tiers/mine`, `POST /api/subscription-tiers/{id}/subscribe` | Customer | Current tier, switch to the free tier |
| | `POST /api/subscription-tiers`; `PUT, DELETE /api/subscription-tiers/{id}` | Admin | Manage tiers |
| Points | `GET /api/rewards/mine`, `POST /api/rewards/redeem` | Customer | Balance, history, turn points into wallet credit |
| | `GET, POST /api/rewards`; `GET, DELETE /api/rewards/{id}` | Admin | Ledger, give or take points |
| | `GET /api/reward-rules/active` | Anyone | The rule in use |
| | `GET, POST /api/reward-rules`; `GET, PUT, DELETE /api/reward-rules/{id}` | Admin | Manage rules |
| Live flights | `GET /api/live-flights/reservation/{id}` | Signed in, own bookings | Live position of a booking |
| | `GET /api/live-flights/active`; `GET, POST /api/live-flights`; `GET, PUT, DELETE /api/live-flights/{id}` | Owner, admin | Flights in the air, position reports |
| | `POST /api/live-flights/demo-flight`, `POST /api/live-flights/simulate-tick` | Admin | Demo helpers |
| Reports | `GET /api/reports/dashboard` | Admin | Dashboard figures |
| | `GET /api/reports/sales`, `/routes`, `/utilization` (add `?format=csv`) | Admin | Reports and CSV downloads |
| | `GET /api/reports/public-stats` | Anyone | Figures for the home page |
| Audit log | `GET /api/audit-logs`, `GET /api/audit-logs/entity-types` | Admin | Browse changes |
| Status | `GET /` (Razor view), `GET /health` | Anyone | Status page and health check |
