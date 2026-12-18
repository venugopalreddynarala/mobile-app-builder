import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { RestaurantInput } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

const Overview = z.object({
  revenuePaise: z.number(),
  ordersToday: z.number(),
  activeOrders: z.number(),
  occupiedTables: z.number(),
  totalTables: z.number(),
  pendingBills: z.number(),
  pendingPaise: z.number(),
  avgOrderPaise: z.number(),
});

export const Route = createFileRoute("/api/public/staff/overview")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getOverview",
        input: RestaurantInput,
        output: Overview,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("restaurant_overview", { p_restaurant: input.restaurantId });
          check(error);
          const row = (data ?? {}) as Record<string, number | undefined>;
          const n = (key: string) => Number(row[key] ?? 0);
          return {
            revenuePaise: n("revenue_paise"),
            ordersToday: n("orders_today"),
            activeOrders: n("active_orders"),
            occupiedTables: n("occupied_tables"),
            totalTables: n("total_tables"),
            pendingBills: n("pending_bills"),
            pendingPaise: n("pending_paise"),
            avgOrderPaise: n("avg_order_paise"),
          };
        },
      }),
    ),
  },
});
