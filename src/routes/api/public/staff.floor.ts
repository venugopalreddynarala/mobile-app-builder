import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { FloorRequest, FloorTable, RestaurantInput, iso } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/floor")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getFloor",
        input: RestaurantInput,
        output: z.object({ tables: z.array(FloorTable), requests: z.array(FloorRequest) }),
        handler: async ({ input, supabase }) => {
          const [tables, sessions, requests] = await Promise.all([
            supabase.from("dining_tables").select("id, label, seats, pin, ordering_enabled").eq("restaurant_id", input.restaurantId),
            supabase.from("table_sessions").select("id, table_id").eq("restaurant_id", input.restaurantId).eq("status", "open"),
            supabase
              .from("service_requests")
              .select("id, type, status, created_at, table:dining_tables(label)")
              .eq("restaurant_id", input.restaurantId)
              .neq("status", "completed")
              .order("created_at"),
          ]);
          check(tables.error);
          check(sessions.error);
          check(requests.error);
          return {
            tables: (tables.data ?? [])
              .map((t) => ({
                id: t.id,
                label: t.label,
                seats: t.seats,
                pin: t.pin,
                orderingEnabled: t.ordering_enabled,
                sessionId: sessions.data?.find((s) => s.table_id === t.id)?.id ?? null,
              }))
              .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
            requests: (requests.data ?? []).map((r) => ({
              id: r.id,
              tableLabel: r.table?.label ?? "?",
              type: r.type,
              status: r.status,
              createdAt: iso(r.created_at),
            })),
          };
        },
      }),
    ),
  },
});
