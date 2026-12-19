# SmartQR project rules

- **Three surfaces, one backend.** Website (TanStack Start, `src/`) serves diners and the owner dashboard; the staff phone app is Expo (`expo/`); both use Lovable Cloud. Why: diners must order with no install, staff install one role-based app.
- **Rules live in database functions.** Orders, status changes, table visits, bills and payments are written only through `staff_*` / `diner_*` functions; operational tables have no write policies. Why: prices, roles and allowed steps are checked in one place for every client.
- **Diners have no account.** Diner calls go through server functions in `src/lib/diner.functions.ts`, which verify the visit's `diner_token` before using the admin client; never add anonymous table access. Why: a QR code alone must not expose a restaurant's data.
- **Roles are per restaurant** in `restaurant_memberships`, never on `profiles`. Why: one person can work at several restaurants.
- **Phone app data** goes only through zod operations in `src/routes/api/public/staff.*.ts` and the generated `expo/lib/api.gen.ts`. Why: installed builds depend on that contract.
- **Money is integer paise**; format only at display. Why: no rounding drift between order, bill and payment.
- **Client rule mirrors** (`src/lib/rules.ts`) only decide what to show; add a matching test in `src/test/` when a rule changes. `src/test/backend-rules.test.ts` runs against the demo café and needs `SMARTQR_DEMO_PASSWORD`.
- **Secrets check before every commit.** Run `bun run check:secrets` and fix what it reports before `git commit`; `.githooks/pre-push` and the GitHub workflow run the same script. Why: no key or password may reach the repository.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
