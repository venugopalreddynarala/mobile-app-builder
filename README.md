# SmartQR – Intelligent Restaurant

> **Copyright © 2026 Venu Gopal Reddy Narala. All rights reserved.**
> This code is **confidential and not open source**. Nobody may read, copy, reuse, modify, deploy or redistribute any part of it without written permission from the owner. To ask for permission, contact Venu Gopal Reddy Narala. See [LICENSE](./LICENSE).

SmartQR lets a restaurant run a whole table visit from a QR code. Diners scan the code on their table, order and pay from their phone's browser with nothing to install, and the restaurant's staff run the kitchen, the floor and the till from one phone app that shows each person the screens for their role.

Built for restaurants in India: prices in rupees, tax per restaurant, UPI-style payment choices.

## Contents

- [Who uses what](#who-uses-what)
- [Features](#features)
- [How a visit works](#how-a-visit-works)
- [Roles](#roles)
- [Architecture](#architecture)
- [Project layout](#project-layout)
- [Data model](#data-model)
- [Rules the backend enforces](#rules-the-backend-enforces)
- [Security](#security)
- [Running locally](#running-locally)
- [Tests](#tests)
- [Roadmap](#roadmap)
- [Copyright and licence](#copyright-and-licence)

## Who uses what

| Person | Uses | Needs an account |
| --- | --- | --- |
| Diner | The website, opened by the table's QR code | No |
| Owner, manager | The website dashboard and the staff phone app | Yes |
| Waiter, kitchen staff, cashier | The staff phone app (iPhone and Android) | Yes |

## Features

### Diners (browser, no install, no sign-up)

- Scan the table's QR code and enter the table's 4-digit PIN
- Browse the menu by category, search, and filter to vegetarian only
- Item photos, veg and non-veg markers, sizes and add-ons
- Cart with tax shown before ordering; add more orders during the visit
- Live order timeline: Placed → Accepted → Preparing → Ready → Served
- Call a waiter, ask for water or ask for the bill (no duplicate requests)
- One running bill for the whole visit
- Pay online (UPI, card, net banking or wallet) and receive a 4-digit payment code — **currently a demo, no money is taken**
- Download a PDF receipt once the bill is closed

### Owner dashboard (website)

- Restaurant sign-up and profile: name, logo, address, tax rate
- Overview of today's orders, revenue and open tables
- Live orders board with station filter, search, delay highlight and optional sound
- Tables and QR codes: PIN per table, switch ordering on or off, open or free a table, download a QR as PNG, print every table's QR as a PDF sheet, regenerate a QR
- Menu editor: categories, items, photos, variants, add-ons, availability, popular and recommended flags
- Staff: invite by email with a role, change roles, remove people
- Billing: open and paid bills, breakdown, cash or card confirmation, online payment code check

### Staff phone app (iPhone and Android)

One app; after sign-in each person lands on the section for their role.

- **Today** – the day's figures (owner, manager)
- **Orders** – kitchen board with station filter, minutes waiting, per-item ticks and status buttons
- **Floor** – diner requests, orders ready to serve, tables with their PIN, open or free a table, take an order at the table
- **Bills** – open bills, cash or card confirmation, online payment code check
- **Stock** – mark items available or sold out

## How a visit works

```text
Diner scans QR ──► enters table PIN ──► orders from the menu
                                              │
                                              ▼
Kitchen (phone app):  Accept ──► Start preparing ──► Mark ready
                                              │
                                              ▼
Waiter (phone app):   sees "ready" ──► serves ──► marks served
                                              │
                                              ▼
Diner asks for the bill, then either
  • pays at the counter ──► cashier confirms cash or card
  • pays online ──► gets a 4-digit code ──► cashier, manager or owner
                                            enters the code
                                              │
                                              ▼
Bill closed ──► table freed ──► table PIN changes ──► diner gets a receipt
```

## Roles

| Can do | Owner | Manager | Cashier | Kitchen | Waiter |
| --- | :-: | :-: | :-: | :-: | :-: |
| Edit restaurant, menu, tables, staff | ✔ | ✔ | | | |
| See the day's figures | ✔ | ✔ | | | |
| Move orders through the kitchen | ✔ | ✔ | | ✔ | |
| Serve orders, open tables, take orders | ✔ | ✔ | | | ✔ |
| Confirm payment and close a bill | ✔ | ✔ | ✔ | | |
| Verify an online payment code | ✔ | ✔ | ✔ | | |

Roles are held per restaurant, so one person can have different roles in different restaurants.

## Architecture

```text
┌────────────────────┐   ┌────────────────────────┐   ┌──────────────────────┐
│ Diner (browser)    │   │ Owner dashboard (web)  │   │ Staff app (Expo)     │
│ /menu/:slug/:token │   │ /app/*                 │   │ iPhone and Android   │
└─────────┬──────────┘   └───────────┬────────────┘   └──────────┬───────────┘
          │ server functions         │ signed-in queries         │ typed API
          │ (visit token checked)    │ (row-level security)      │ /api/public/staff/*
          ▼                          ▼                           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ TanStack Start server (src/)                                                 │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ Postgres: tables + row-level security + rule functions (staff_*, diner_*)    │
│ Auth (email and password for staff) · private file storage · live updates    │
└──────────────────────────────────────────────────────────────────────────────┘
```

| Layer | Technology |
| --- | --- |
| Website | TanStack Start, React, TypeScript, Tailwind CSS, shadcn/ui |
| Phone app | Expo (React Native), TypeScript |
| Backend | Postgres with row-level security, auth, storage and realtime |
| Validation | zod schemas shared by the server routes and the generated phone client |
| Tests | Vitest, plus Playwright runs of the full visit |

## Project layout

```text
src/
  routes/
    index.tsx                  landing page
    auth.tsx                   staff sign-in and sign-up
    menu.$slug.$token.tsx      the diner's page for one table
    _authenticated/…           owner dashboard
    api/public/staff.*.ts      the phone app's API
  lib/
    rules.ts                   display-only mirrors of the backend rules
    diner.functions.ts         server functions the diner page calls
    diner.server.ts            visit-token check, then database access
    api-schemas/               zod schemas for the phone API
  test/                        rule tests
expo/
  app/                         screens (sign-in, home, take order)
  components/staff/            Today, Kitchen, Floor, Bills, Stock
  lib/api.gen.ts               generated client for the phone API
supabase/
  migrations/                  schema, access rules and rule functions
scripts/gen-api.ts             regenerates the phone client
```

## Data model

Every table carries the restaurant it belongs to.

- **People** – `profiles`, `restaurants`, `branches`, `restaurant_memberships`, `staff_invites`
- **Tables** – `dining_tables`, `qr_tokens`, `table_sessions`
- **Menu** – `menu_categories`, `menu_items`, `menu_item_variants`, `menu_item_addons`
- **Orders** – `orders`, `order_items`, `order_status_history`, `service_requests`
- **Money** – `bills`, `bill_items`, `payments`, `online_payments`
- **Trail** – `audit_logs`

All amounts are stored as whole paise and formatted only when shown.

## Rules the backend enforces

These are checked in database functions, so the website and the phone app cannot disagree.

- Prices are looked up on the server; a diner's device never sets a price
- An order's items are copied at order time, so later menu edits do not change old orders
- A repeated tap cannot place the same order twice
- An order may only move along allowed steps, and only by a role allowed to make that step
- One open visit per table and one bill per visit
- A bill cannot be closed while any order is still being prepared
- Only a cashier, manager or owner can confirm a payment
- After an online payment the diner cannot add orders, and the bill closes only when the right 4-digit code is entered for the right amount
- Closing a bill frees the table and changes its PIN
- A visit ends after 8 hours for diners; staff can carry it on

## Security

- Diners have no account. A table's QR link plus its PIN opens a visit, and every diner request is checked against that visit's private token on the server
- Staff can read only their own restaurant's rows; orders, bills and payments have no direct write access at all
- The online payment code is stored where staff accounts cannot read it
- Logos and menu photos are kept in private storage
- Payments, table closures and QR changes are written to an audit trail
- No private keys are stored in this repository

## Running locally

Requires [Bun](https://bun.sh) and a backend project with the migrations in `supabase/migrations` applied.

```sh
bun install
bun run dev            # website on http://localhost:8080

cd expo
bun install
bun run start          # staff phone app
```

After changing anything under `src/routes/api/public/`, regenerate the phone client:

```sh
bun run gen:api
```

## Tests

```sh
bun run test
```

- `src/test/rules.test.ts` – totals and tax, order steps, role rights, messages
- `src/test/backend-rules.test.ts` – runs the real backend rules against a demo restaurant. It is skipped unless `SMARTQR_DEMO_PASSWORD` is set; `SMARTQR_TEST_TABLE` chooses the table it uses

### Secrets check

```sh
bun run check:secrets
```

Scans every tracked file for API keys, tokens, passwords, private keys and key files, and fails if it finds one. It reports the file, the line and the kind of secret, never the value. It runs in three places:

- before each change is saved from the Lovable editor
- as a pre-push hook on a local computer — turn it on once with `git config core.hooksPath .githooks`
- on GitHub after every push (`.github/workflows/secrets-check.yml`)

A line that only looks like a secret can be accepted with the comment `secrets-check: allow`.

## Roadmap

- **Done** – diner ordering, owner dashboard, role-based staff app, counter billing, demo online payment with code check
- **Next** – real online payment, sales charts and reports, feedback, several branches, GST invoices and kitchen tickets, coupons, split bills, push notifications
- **Later** – recommendations and an assistant, inventory, subscriptions, loyalty, App Store and Google Play release

## Copyright and licence

Copyright © 2026 Venu Gopal Reddy Narala. All rights reserved.

This is proprietary, confidential software. Reading it needs the owner's written permission in advance, and being able to see this repository does not give you permission to use it. Copying, modifying, deploying, redistributing or building a similar product from this code, design or documentation is prohibited without prior written permission. Full terms are in [LICENSE](./LICENSE).
