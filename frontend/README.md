# FLYNX web app

The Next.js frontend for FLYNX: the customer site, the operator portal and the admin portal. It is the view layer. It shows the pages and forms, and sends every read and write to the C# API in [`../backend/Flynx.Api`](../backend/Flynx.Api). Supabase is used here only for signing in; the browser never reads the database directly.

## Run it

You need Node.js 20.9 or newer, and the API running first. The [setup guide](../docs/04-setup.md) covers both.

```bash
cp .env.local.example .env.local   # then fill in the three values below
npm install
npm run dev                        # http://localhost:3000
```

## Environment variables

| Name | Value | Where to find it |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Address of the FLYNX API | `http://localhost:5080` when running locally |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL | Supabase dashboard, **Connect** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key, `sb_publishable_...` | Supabase dashboard, **Project Settings**, **API Keys** |

Anything starting with `NEXT_PUBLIC_` is sent to the browser, so never put the secret key here. Restart `npm run dev` after changing `.env.local`. Until the Supabase values are filled in, the public pages still work and the sign-in pages show a reminder to add them.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000, reloads as you edit |
| `npm run build` | Production build |
| `npm run start` | Serves the production build |
| `npm run lint` | Checks the code with ESLint |
| `npx tsc --noEmit` | Checks types without building |
| `npm run build:map` | Rebuilds the coastlines in `src/lib/geo/region.json`. Only needed if the map area changes. |

## Folders

```
src/
  app/
    (site)/              customer site: home, search, fleet, membership, sign-in and registration
      (customer)/        pages that need a customer sign-in: book, trips, wallet, rewards, profile, account
    owner/
      (auth)/            operator sign-in and registration
      (portal)/          operator portal: dashboard, aircraft, crew, reservations, live flight, profile
    admin/
      (auth)/            admin sign-in
      (portal)/          admin portal: dashboard, accounts, operators, airports, aircraft, crew,
                         reservations, live flights, payments, wallets, tiers, points, reports, audit log
  components/            shared UI: forms, fare breakdown, maps, charts, dialogs, toasts
    portal/              tables and editors shared by the operator and admin portals
  lib/
    api.ts               calls the API with the signed-in user's token and turns errors into field messages
    auth.tsx             sign-in state, plus the user's FLYNX profile and role
    supabase.ts          the Supabase client, used for sign-in only
    hooks.ts             data loading and form helpers
    format.ts            pesos, Philippine time, distances and durations
    labels.ts            display names for statuses, roles and types
    types.ts             TypeScript types matching the API's responses
```

Folders in brackets, such as `(portal)`, group pages that share a layout without adding to the address: `admin/(portal)/airports` is served at `/admin/airports`.

[Section 3 of the docs](../docs/03-architecture.md) follows one form from this app through the API to the database.
