# SmartQR plan

## What gets built

Two parts that share one set of data and accounts:

1. **Staff app for iPhone and Android.** One app for owners, managers, waiters, kitchen staff and cashiers. After login it opens the dashboard for that person's role.
2. **Website.** The diner's ordering pages opened from a table QR code (no install, no registration), restaurant sign-up, and a browser version of the owner dashboard for jobs that need a large screen, such as printing QR codes.

```text
Diner's phone browser          Staff phone app                Owner's browser
  scan table QR                  login -> role dashboard        sign up, set up
  menu, cart, order              owner / manager                menu, tables
  live tracking                  waiter / kitchen / cashier     QR print sheets
  call waiter, bill
         \                            |                            /
          +----------- one shared backend (Lovable Cloud) --------+
```

## Phase 1: core working version (this plan)

Built and tested end to end before anything from Phase 2 starts.

### Step 1: Foundations
- Create the website and the phone app, then turn on Lovable Cloud for data, sign-in, file storage and live updates.
- Email and password sign-in for staff. Diners never sign in.
- A warm, restaurant-inspired brand for SmartQR, shared by the app and the website, with light and dark modes for staff screens.

### Step 2: Restaurant setup (website and owner dashboard)
- Owner signs up and creates a restaurant: name, address, logo, contact details, opening hours, GST number, tax rate, currency (INR).
- Invite staff by email and assign a role: manager, cashier, kitchen staff or waiter.
- Menu management: categories, items, photos, prices, descriptions, veg / non-veg marker, variants, add-ons, available / out of stock.
- Tables: create, edit, remove, switch ordering on or off.
- QR codes: one unguessable code per table, download as PNG or PDF, bulk print sheet, regenerate (the old code stops working at once).

### Step 3: Diner ordering (browser, from the QR code)
- Opens the right restaurant and table, with name, logo and table number.
- A table session starts only after the diner enters the table PIN shown by staff, or after a waiter opens the table from the app.
- Browse by category, search, filter, see popular and recommended items.
- Cart with quantity changes, options, special instructions, subtotal, tax and total.
- Place order, add more orders to the same session, see earlier orders from this session.
- Live order timeline: Placed, Accepted, Preparing, Ready, Served, Completed, Cancelled.
- Call waiter, request water, request bill. A second identical pending request is blocked.

### Step 4: Staff app dashboards by role
- **Kitchen:** New, Preparing and Ready columns with order number, table, items, options, instructions and elapsed time; accept, start, mark items or the whole order ready; delayed orders highlighted; station filter (kitchen, beverages, desserts); optional sound for new orders.
- **Waiter:** tables and occupancy, open a table session, live waiter / water / bill requests to acknowledge and complete, ready orders to mark served, take a manual order or add to an existing session.
- **Cashier:** open bills, one combined bill per table session with tax, record cash or card payment at the counter, receipt.
- **Owner and manager:** today's revenue, orders, active orders, occupied and free tables, pending payments, plus menu availability, tables and staff. All numbers come from real orders.

### Step 5: Billing and counter payment
- One bill per dining session that collects every order in it.
- Only a cashier, manager or owner can confirm a counter payment.
- Paid bills close the table session and free the table.
- Receipt the diner can view and download.

### Step 6: Demo data and checks
- A demo café with the sample menu (Cappuccino ₹180, Cold Brew ₹210, Croissant ₹150, Margherita Pizza ₹299, Chocolate Brownie ₹160), tables and one test account per role.
- Automated tests for the rules that matter: totals and tax calculated on the server, allowed order status changes, out-of-stock items rejected, invalid or regenerated QR codes rejected, duplicate orders rejected, one restaurant unable to read another's data.
- A run through acceptance scenarios 1 to 12 and 18 to 20 from the brief, in the diner browser pages and the staff app together.

## Later phases (separate plans, after Phase 1 is approved as working)

- **Phase 2:** Razorpay online payment (UPI, cards, wallets) in test mode first, sales charts and reports, feedback, multiple branches, printable GST invoices and kitchen tickets, coupons, split and partial payments, push notifications.
- **Phase 3:** AI recommendations, sales forecasting and the business assistant, inventory and suppliers, subscription plans and the platform-owner dashboard, loyalty, store submission.

## Differences from the brief

- **Phone app:** built as a real native app (Expo) rather than a website wrapped with Capacitor, because that is the kind of phone app this project supports. It installs from the App Store and Google Play; publishing there needs paid Apple and Google developer accounts.
- **Offline install of the website (PWA):** not included in Phase 1, since staff install the phone app and diners need no install. It can be added in Phase 2 if still wanted.
- **Request rate limiting:** not built, as the platform has no standard way to do it. Duplicate orders and duplicate service requests are still blocked.
- **AI:** will use Lovable's built-in AI service in Phase 3, so no Gemini or OpenAI key is needed.
- **Razorpay:** needs your Razorpay test keys when Phase 2 starts.
- Payments, printing and push notifications will not be described as working until they are connected and tested.

## Technical details

- Website: TanStack Start (React, TypeScript, Tailwind, shadcn). Phone app: Expo under `expo/`. The website is scaffolded first, then Lovable Cloud is enabled, then the phone app.
- The phone app reads and writes through typed server routes on the website; it keeps its own client only for sign-in and live updates.
- Roles live in a `restaurant_memberships` table (user, restaurant, role), never on the profile, and are checked with security-definer functions inside row-level security policies. `profiles` holds name and avatar.
- Phase 1 tables: profiles, restaurants, restaurant_memberships, staff_invites, dining_tables, qr_tokens, table_sessions, menu_categories, menu_items, menu_item_variants, menu_item_addons, orders, order_items, order_status_history, service_requests, bills, bill_items, payments, audit_logs. Every restaurant-owned table carries `restaurant_id`; a `branches` table and `branch_id` columns are created now with one default branch so Phase 2 multi-branch needs no restructuring.
- Diners have no account: QR token and PIN are checked on the server, which issues a signed, expiring session token. All diner reads and writes go through server routes that verify it; diner tables have no anonymous access.
- Order creation, status changes and bill updates run as single database functions: prices are looked up on the server, item names and prices are copied into `order_items`, a client-supplied idempotency key blocks duplicates, and status transitions are validated against an allowed map.
- Live updates: orders, order status, service requests, table occupancy and menu availability, scoped to the restaurant for staff and to the session for diners.
- QR images generated in the browser; PDF sheets generated for download. Logos and food photos in Cloud storage with per-restaurant write rules.
