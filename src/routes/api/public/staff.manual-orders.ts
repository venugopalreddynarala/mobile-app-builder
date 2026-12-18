import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/manual-orders")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "placeStaffOrder",
        input: z.object({
          tableId: z.uuid(),
          key: z.string().min(8).max(100),
          note: z.string().max(500),
          lines: z
            .array(z.object({ menuItemId: z.uuid(), variantId: z.uuid().nullable(), quantity: z.number().int().min(1).max(50) }))
            .min(1)
            .max(50),
        }),
        output: z.object({ orderId: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("staff_place_order", {
            p_table: input.tableId,
            p_key: input.key,
            p_note: input.note,
            p_items: input.lines.map((l) => ({ menu_item_id: l.menuItemId, variant_id: l.variantId, addon_ids: [], quantity: l.quantity, instructions: "" })),
          });
          check(error);
          return { orderId: data as string };
        },
      }),
    ),
  },
});
