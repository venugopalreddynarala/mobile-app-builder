import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { BellRing } from "lucide-react";

import { PageHeader, RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import { Button } from "@/components/ui/button";
import { useRestaurant } from "@/hooks/use-restaurant";
import { formatINR } from "@/lib/rules";
import { overviewQuery, requestsQuery } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/app/")({
  loader: async ({ context }) => {
    const id = context.membership.restaurant.id;
    await Promise.all([
      context.queryClient.ensureQueryData(overviewQuery(id)),
      context.queryClient.ensureQueryData(requestsQuery(id)),
    ]);
  },
  component: OverviewPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const REQUEST_LABEL = { waiter: "Waiter called", water: "Water requested", bill: "Bill requested" } as const;

function OverviewPage() {
  const { restaurant, role, canManage } = useRestaurant();
  const { data: stats } = useSuspenseQuery(overviewQuery(restaurant.id));
  const { data: requests } = useSuspenseQuery(requestsQuery(restaurant.id));

  if (!canManage) {
    const to = role === "kitchen" ? "/app/orders" : role === "cashier" ? "/app/billing" : "/app/tables";
    return <Navigate to={to} replace />;
  }

  const cards = [
    { label: "Revenue today", value: formatINR(stats.revenue_paise), hint: "Payments recorded today" },
    { label: "Orders today", value: String(stats.orders_today), hint: `Average ${formatINR(stats.avg_order_paise)} per order` },
    { label: "Active orders", value: String(stats.active_orders), hint: "Placed, in the kitchen or ready" },
    { label: "Tables occupied", value: `${stats.occupied_tables} / ${stats.total_tables}`, hint: `${stats.total_tables - stats.occupied_tables} free` },
    { label: "Unpaid bills", value: String(stats.pending_bills), hint: `${formatINR(stats.pending_paise)} waiting at the counter` },
  ];

  return (
    <div>
      <PageHeader title={restaurant.name} description="Today at a glance. Figures update as orders and payments come in." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card, index) => (
          <div
            key={card.label}
            className={index === 0 ? "rounded-xl bg-ink p-5 text-ink-foreground shadow-lift" : "rounded-xl border bg-card p-5"}
          >
            <p className={index === 0 ? "text-sm text-ink-foreground/70" : "text-sm text-muted-foreground"}>{card.label}</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums">{card.value}</p>
            <p className={index === 0 ? "mt-1 text-xs text-ink-foreground/60" : "mt-1 text-xs text-muted-foreground"}>{card.hint}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting on the floor</h2>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/tables">Open tables</Link>
          </Button>
        </div>
        {requests.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No table is waiting for a waiter, water or the bill.</p>
        ) : (
          <ul className="mt-3 divide-y">
            {requests.map((request) => (
              <li key={request.id} className="flex items-center gap-3 py-3 text-sm">
                <BellRing className="size-4 shrink-0 text-warning" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">Table {request.table?.label ?? "?"}</span> · {REQUEST_LABEL[request.type]}
                </span>
                <span className="shrink-0 text-muted-foreground">{request.status === "pending" ? "New" : "On the way"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
