import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Ok, Order, OrderStatus, RestaurantInput, iso } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/orders")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listOrders",
        input: RestaurantInput,
        output: z.object({ orders: z.array(Order) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("orders")
            .select("id, order_number, status, source, note, created_at, items:order_items(id, name, variant_name, addons, quantity, instructions, station, is_ready), table:dining_tables(label)")
            .eq("restaurant_id", input.restaurantId)
            .in("status", ["placed", "accepted", "preparing", "ready"])
            .order("created_at", { ascending: true })
            .limit(200);
          check(error);
          return {
            orders: (data ?? []).map((o) => ({
              id: o.id,
              orderNumber: o.order_number,
              tableLabel: o.table?.label ?? "?",
              status: o.status,
              source: o.source,
              note: o.note,
              createdAt: iso(o.created_at),
              items: o.items.map((i) => ({
                id: i.id,
                name: i.name,
                variantName: i.variant_name,
                addons: Array.isArray(i.addons) ? i.addons.map((a) => String((a as { name?: unknown } | null)?.name ?? "")) : [],
                quantity: i.quantity,
                instructions: i.instructions,
                station: i.station,
                isReady: i.is_ready,
              })),
            })),
          };
        },
      }),
      apiPost({
        name: "updateOrderStatus",
        input: z.object({ orderId: z.uuid(), status: OrderStatus }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_update_order_status", { p_order: input.orderId, p_status: input.status })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
