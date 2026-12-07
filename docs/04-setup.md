# 4. Setup guide

This gets FLYNX running on your computer against your team's Supabase project. Plan on about 20 minutes the first time.

## 4.1 What you need

- **.NET 10 SDK**: check with `dotnet --version`.
- **Node.js 20.9 or newer**: check with `node -v`.
- A **Supabase** account with access to the team's organization.
- An editor: Visual Studio 2022 or newer (open `backend/Flynx.sln`), or VS Code.
- For Google sign-in only: a Google Cloud account.

## 4.2 Create the Supabase project

1. In the Supabase dashboard, open the team's organization and choose **New project**. Pick the **Southeast Asia (Singapore)** region and set a **database password**. Save it in your password manager: Supabase shows it only once.
2. Wait for the project to finish setting up.

You'll copy four values from the dashboard. Keep them out of chat messages and screenshots.

| Value | Where in the dashboard | Goes into |
|---|---|---|
| Project URL, like `https://abcdefghij.supabase.co` | **Connect**, or **Project Settings > Data API** | backend and frontend |
| Publishable key (`sb_publishable_...`) | **Project Settings > API Keys** | backend and frontend |
| Secret key (`sb_secret_...`) | **Project Settings > API Keys** | backend only, optional |
| Session pooler connection string | **Connect > Connection string > Session pooler** | backend only |

Older projects show an `anon` key instead of a publishable key. It works the same way.

### Connection string

In **Connect**, choose the **Session pooler** connection, not "Direct connection". The direct connection needs IPv6, which many home and school networks don't have. Turn the URI it shows into the .NET format:

```
Host=aws-0-ap-southeast-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.YOUR-PROJECT-REF;Password=YOUR-DATABASE-PASSWORD;SSL Mode=Require;Maximum Pool Size=10
```

Copy the host from the dashboard: it can start with `aws-0` or `aws-1`, depending on the project. The username is `postgres.` followed by your project ref.

### Sign-in settings

In **Authentication > URL Configuration**:

- **Site URL**: `http://localhost:3000`
- **Redirect URLs**: add `http://localhost:3000/**`

In **Authentication > Sign In / Providers**:

- Keep **Email** turned on. The demo accounts use it.
- For the demo, you can turn off **Confirm email** so new test accounts can sign in straight away. Supabase's built-in email sender only allows a few emails an hour.

### Google sign-in (optional)

1. In Google Cloud Console, open **APIs & Services > Credentials** and choose **Create credentials > OAuth client ID**, type **Web application**.
2. Under **Authorized JavaScript origins**, add `http://localhost:3000`.
3. Under **Authorized redirect URIs**, add `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`.
4. Copy the client ID and client secret into Supabase, under **Authentication > Sign In / Providers > Google**, and turn it on.

The "Continue with Google" buttons then work in all three portals. An admin account still has to exist first (see 4.6).

## 4.3 Start the backend

```bash
cd backend/Flynx.Api
cp appsettings.Local.example.json appsettings.Local.json
```

Open `appsettings.Local.json` and fill in:

| Setting | Value |
|---|---|
| `ConnectionStrings:DefaultConnection` | The session pooler connection string |
| `Supabase:Url` | The project URL |
| `Supabase:PublishableKey` | The publishable key |
| `Supabase:SecretKey` | The secret key, so the API can create the demo logins. Leave it empty if you'd rather sign the demo accounts up by hand. |
| `Supabase:JwtSecret` | Leave empty, unless **Project Settings > JWT Keys** says your project still signs tokens with the legacy JWT secret. Then paste that secret. |

`appsettings.Local.json` is listed in `.gitignore`, so the keys stay on your computer. Never put real keys in `appsettings.json`.

Run the API:

```bash
dotnet run
```

Or, in Visual Studio, open `backend/Flynx.sln`, choose the **http** profile and press F5.

The API listens on `http://localhost:5080`. On its first start it:

1. applies the EF Core migrations, creating the 15 tables,
2. loads the demo data,
3. creates a Supabase login for each demo account (only if the secret key is set),
4. puts one demo flight in the air.

Open `http://localhost:5080/` to check. The status page should say "Database online" and "Migrations up to date", and list row counts for every table. `http://localhost:5080/scalar` lists every API route.

On the very first start, the log shows two `fail:` lines about `__EFMigrationsHistory`. That's EF Core checking for its history table before creating it, and you can ignore them.

## 4.4 Start the frontend

In a second terminal:

```bash
cd frontend
cp .env.local.example .env.local
```

Fill in `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:5080
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR-KEY
```

Only the publishable key goes here, never the secret key: everything in `NEXT_PUBLIC_` variables is sent to the browser.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

For a production build, which loads faster during a presentation: `npm run build`, then `npm start`.

## 4.5 Sign in

Every demo account uses the password `Flynx@2026!`.

| Portal | Sign in at | Email |
|---|---|---|
| Customer | `http://localhost:3000/login` | `customer@flynx.test` (Juan Dela Cruz, Gold member) |
| Operator | `http://localhost:3000/owner/login` | `owner@flynx.test` (Maria Santos, Santos Aviation Group) |
| Admin | `http://localhost:3000/admin/login` | `admin@flynx.test` (Andrea Villareal) |

More customers: `ana.reyes@`, `miguel.tan@`, `sofia.garcia@` and `paolo.aquino@flynx.test`. More operators: `ramon.villanueva@`, `isabel.mendoza@` and `carmela.lim@flynx.test` (Carmela is still waiting for verification).

If you left the secret key empty, the demo accounts have no logins yet. Either add the key and restart the API, or sign up in the app with one of the emails above: the new login links to the existing demo profile. Since `flynx.test` addresses can't receive email, turn off **Confirm email** first.

## 4.6 Make yourself an admin

Admins can't sign up. To add a teammate:

1. Sign in as `admin@flynx.test`.
2. Go to **Customers and staff** and choose **Add account**, with role Administrator and the teammate's real email.
3. The teammate signs in with Google, or signs up with that email. The account is linked to the admin profile on the first sign-in.

## 4.7 Test payments

The sandbox gateway moves no real money.

| Card number | Result |
|---|---|
| 4242 4242 4242 4242 (Visa) | Paid |
| 5555 5555 5555 4444 (Mastercard) | Paid |
| 4000 0000 0000 0002 | Declined by the bank |
| 4000 0000 0000 9995 | Insufficient funds |

Use any future expiry date and any 3-digit CVC. E-wallet numbers ending in 0000 are declined. Bank transfers and crypto payments are confirmed straight away.

## 4.8 Email (optional)

FLYNX sends booking, payment and cancellation emails when the `Email` section of `appsettings.Local.json` has an SMTP server (`SmtpHost`, `SmtpPort`, `Username`, `Password`, `FromAddress`). Without one, each email is written to the API log instead, so nothing breaks.

## 4.9 Settings you might change

These live in `backend/Flynx.Api/appsettings.json`:

| Setting | Default | Meaning |
|---|---|---|
| `Booking:HoldMinutes` | 30 | How long an unpaid booking holds the aircraft |
| `Booking:PrepMinutes`, `TurnaroundMinutes` | 60, 60 | Aircraft time blocked before departure and after arrival |
| `Booking:MinLeadHours`, `MaxAdvanceDays` | 2, 365 | How early and how far ahead customers can book |
| `Booking:InsurancePerPassengerPerLeg` | 1500 | Trip insurance price, PHP |
| `Booking:FullRefundHours`, `PartialRefundHours`, `PartialRefundPercent` | 48, 24, 50 | Cancellation refunds |
| `Booking:CommissionPercent` | 10 | FLYNX's share of booking revenue |
| `LiveFlight:SimulatorEnabled`, `TickSeconds` | true, 30 | Simulated positions for flights in the air |
| `Seed:DemoData` | true | Load demo data into an empty database |
| `Seed:DemoPassword` | `Flynx@2026!` | Password for the demo logins |

## 4.10 When something goes wrong

| What you see | Cause and fix |
|---|---|
| API log: "ConnectionStrings:DefaultConnection is not set" | `appsettings.Local.json` is missing, or still has the placeholders. It must be in `backend/Flynx.Api/`. |
| API log: timeout or "network is unreachable" | You used the direct connection. Use the session pooler string (4.2). |
| API log: "password authentication failed" | Wrong database password, or the username isn't `postgres.YOUR-PROJECT-REF`. Reset the password under **Project Settings > Database** if you lost it. |
| Status page says "Database offline" | Same as the three rows above. The status page shows the error in Development mode. |
| Signed in, but every page says you're not allowed, or the API answers 401 | `Supabase:Url` in the backend doesn't match the frontend's project, or the project uses the legacy JWT secret and `Supabase:JwtSecret` is empty. |
| "Invalid login credentials" for a demo account | The demo login wasn't created. See the end of 4.5. |
| Google sign-in ends on an error page | The redirect URL is missing from **Authentication > URL Configuration**, or the Google client's redirect URI is wrong (4.2). |
| Browser console shows a CORS error | The frontend isn't on `http://localhost:3000`. Add its address to `Cors:AllowedOrigins` in `appsettings.json`. |
| "Email rate limit exceeded" when signing up | Supabase's built-in email sender limit. Turn off **Confirm email** for the demo, or add your own SMTP server under **Authentication > Emails**. |
| Port 5080 or 3000 is already in use | Close the other program, or run `dotnet run --urls http://localhost:5081` and update `NEXT_PUBLIC_API_URL`. |
