# 4. Setup guide

This gets FLYNX running on your computer against your team's Supabase project. Plan on about 20 minutes the first time. To put it online, finish this guide first, then follow 4.11.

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
- Keep **Confirm email** turned on in the project you deploy. With it off, Supabase treats every new email address as confirmed without checking it, so the API won't link a waiting profile (a teammate's admin account, say) to an email sign-up. Those people must sign in with Google instead. Supabase's built-in email sender only allows a few emails an hour, so add your own SMTP server under **Authentication > Emails** if you expect more sign-ups.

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
| `Supabase:SecretKey` | The secret key, so the API can create the demo logins. Leave it empty if you don't need them. |
| `Seed:DemoPassword` | The password for the demo logins, at least 8 characters. Ask your group for the shared one. Leave it empty and no demo logins are created. |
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

Every demo account uses the password in `Seed:DemoPassword`. The group shares it privately; it is never written in the repository, which is public.

| Portal | Sign in at | Email |
|---|---|---|
| Customer | `http://localhost:3000/login` | `customer@flynx.test` (Juan Dela Cruz, Gold member) |
| Operator | `http://localhost:3000/owner/login` | `owner@flynx.test` (Maria Santos, Santos Aviation Group) |
| Admin | `http://localhost:3000/admin/login` | `admin@flynx.test` (Andrea Villareal) |

More customers: `ana.reyes@`, `miguel.tan@`, `sofia.garcia@` and `paolo.aquino@flynx.test`. More operators: `ramon.villanueva@`, `isabel.mendoza@` and `carmela.lim@flynx.test` (Carmela is still waiting for verification).

If the secret key or `Seed:DemoPassword` is empty, the demo accounts have no logins yet. Add both and restart the API. Signing up in the app with a demo email doesn't work: `flynx.test` addresses can't receive the confirmation email, and the API only links a waiting profile to someone who has proved they own the address.

## 4.6 Make yourself an admin

Admins can't sign up. To add a teammate:

1. Sign in as `admin@flynx.test`.
2. Go to **Customers and staff** and choose **Add account**, with role Administrator and the teammate's real email.
3. The teammate signs in with Google using that email, or signs up with it and opens the confirmation email. The account is linked to the admin profile on the first sign-in. An email sign-up that wasn't confirmed by email (because **Confirm email** is off) is never linked.

## 4.7 Test payments

The sandbox gateway moves no real money.

| Card number | Result |
|---|---|
| 4242 4242 4242 4242 (Visa) | Paid |
| 5555 5555 5555 4444 (Mastercard) | Paid |
| 4000 0000 0000 0002 | Declined by the bank |
| 4000 0000 0000 9995 | Insufficient funds |

Use any future expiry date and any 3-digit CVC. QR Ph mobile numbers ending in 0000 are declined. Bank transfers and crypto payments are confirmed straight away.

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
| `Seed:DemoPassword` | empty | Password for the demo logins. Set it in `appsettings.Local.json`, never in `appsettings.json`. |

## 4.10 When something goes wrong

| What you see | Cause and fix |
|---|---|
| API log: "ConnectionStrings:DefaultConnection is not set" | `appsettings.Local.json` is missing, or still has the placeholders. It must be in `backend/Flynx.Api/`. |
| API log: timeout or "network is unreachable" | You used the direct connection. Use the session pooler string (4.2). |
| API log: "password authentication failed" | Wrong database password, or the username isn't `postgres.YOUR-PROJECT-REF`. Reset the password under **Project Settings > Database** if you lost it. |
| Status page says "Database offline" | Same as the three rows above. The status page shows the error in Development mode. |
| Signed in, but every page says you're not allowed, or the API answers 401 | `Supabase:Url` in the backend doesn't match the frontend's project, or the project uses the legacy JWT secret and `Supabase:JwtSecret` is empty. |
| "Invalid login credentials" for a demo account | The demo login wasn't created (see the end of 4.5), or you have an old password. Ask your group for the current one. |
| Google sign-in ends on an error page | The redirect URL is missing from **Authentication > URL Configuration**, or the Google client's redirect URI is wrong (4.2). |
| Browser console shows a CORS error | The frontend isn't on `http://localhost:3000`. Add its address to `Cors:AllowedOrigins` in `appsettings.json`. For the online version, see 4.11. |
| "Email rate limit exceeded" when signing up | Supabase's built-in email sender limit. Wait an hour, sign in with Google instead, or add your own SMTP server under **Authentication > Emails**. Don't turn off **Confirm email** (4.2). |
| Port 5080 or 3000 is already in use | Close the other program, or run `dotnet run --urls http://localhost:5081` and update `NEXT_PUBLIC_API_URL`. |

## 4.11 Deploy online

FLYNX runs online on three services, all with free plans:

| Part | Host | Why |
|---|---|---|
| Frontend (`frontend/`) | Vercel | Built for Next.js. |
| Backend (`backend/`) | Render | Vercel can't run C#. The API also runs background jobs (the flight simulator, booking hold expiry and email), so it needs a server that stays on. |
| Database and sign-in | Supabase | The same project you set up in 4.2. |

Both Vercel and Render deploy again by themselves whenever someone pushes to `main` on GitHub.

### Put the code on GitHub

Create an empty repository on GitHub, then push the project to it. `.gitignore` already keeps `appsettings.Local.json` and `.env.local` out, so no keys get uploaded. Before your first push, run `git status` and check that neither file is listed.

### Deploy the backend on Render

The repository includes `backend/Dockerfile` and `render.yaml`, which tell Render how to build and run the API.

1. Sign in to Render with GitHub and choose **New > Blueprint**.
2. Pick the FLYNX repository. Render reads `render.yaml` and asks for the values below.

   | Variable | Value |
   |---|---|
   | `ConnectionStrings__DefaultConnection` | The session pooler connection string (4.2) |
   | `Supabase__Url` | The project URL |
   | `Supabase__PublishableKey` | The publishable key |
   | `Supabase__SecretKey` | The secret key |
   | `Supabase__JwtSecret` | Leave empty, unless your project uses the legacy JWT secret (see 4.3) |
   | `Cors__AllowedOrigins__0` | The Vercel address, for example `https://flynx.vercel.app`. You get it in the next step, so put a placeholder for now. |
   | `Email__FrontendUrl` | The same Vercel address |
   | `Seed__DemoPassword` | The group's demo password, the same one as in your `appsettings.Local.json` (at least 8 characters). |

   A double underscore in a variable name stands for a nested setting: `Supabase__Url` is `Supabase:Url` in `appsettings.json`.

3. Choose **Apply**. The first build takes about 5 minutes. When it's done, Render shows the API address, like `https://flynx-api.onrender.com`. Open it: the status page should say "Database online".

`Seed__DemoPassword` only applies to demo logins the API creates. Logins that already exist keep their password. Password recovery emails can't help, because `flynx.test` addresses can't receive email. To change the password of every existing demo login at once, run this in the Supabase **SQL Editor**:

```sql
update auth.users
set encrypted_password = extensions.crypt('NEW-DEMO-PASSWORD', extensions.gen_salt('bf'))
where email like '%@flynx.test';
```

### Deploy the frontend on Vercel

1. Sign in to Vercel with GitHub and choose **Add New > Project**. Import the FLYNX repository.
2. Set **Root Directory** to `frontend`. Vercel detects Next.js by itself.
3. Under **Environment Variables**, add:

   ```
   NEXT_PUBLIC_API_URL=https://flynx-api.onrender.com
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR-KEY
   ```

   Use your own Render address, with no slash at the end.
4. Choose **Deploy**. Vercel shows the site address when it's done.

These values are copied into the site when it's built. If you change one later, open **Deployments** in Vercel and redeploy.

### Connect the three

1. In Render, open the `flynx-api` service, then **Environment**. Set `Cors__AllowedOrigins__0` and `Email__FrontendUrl` to the Vercel address and save. Render restarts the API.
2. In Supabase, open **Authentication > URL Configuration**:
   - Change **Site URL** to the Vercel address.
   - Under **Redirect URLs**, add `https://YOUR-APP.vercel.app/**`. Keep `http://localhost:3000/**` so local testing still works.
3. If you use Google sign-in, add the Vercel address to **Authorized JavaScript origins** in Google Cloud Console.

Sign in to each portal on the Vercel address to check.

### Before you present

Render's free plan stops the API after about 15 minutes without visitors. The first page after that takes 30 to 60 seconds to load, and the flight simulator pauses while the API is stopped. Open the site a few minutes before you present so the API is already running.

### When a deployment goes wrong

| What you see | Cause and fix |
|---|---|
| Render build fails at `dotnet restore` or `dotnet publish` | Run `dotnet publish -c Release` in `backend/Flynx.Api` on your computer. It fails the same way and shows the error. |
| Render log: timeout or "network is unreachable" | The connection string is the direct connection. Use the session pooler string (4.2). |
| Site loads, but the browser console shows a CORS error | `Cors__AllowedOrigins__0` in Render doesn't exactly match the Vercel address. Check `https://` and that there is no slash at the end. |
| Site calls `localhost:5080` | `NEXT_PUBLIC_API_URL` wasn't set when Vercel built the site. Set it and redeploy. |
| After signing in, Supabase sends you to `localhost:3000` | The Site URL in Supabase is still `http://localhost:3000`. |
| Vercel preview links (for other branches) show CORS errors | Only the address in `Cors__AllowedOrigins__0` is allowed. Add a preview address as `Cors__AllowedOrigins__1` if you need it. |
