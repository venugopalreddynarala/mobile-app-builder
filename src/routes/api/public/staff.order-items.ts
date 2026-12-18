import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Ok } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/order-items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setOrderItemReady",
        input: z.object({ itemId: z.uuid(), ready: z.boolean() }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_set_item_ready", { p_item: input.itemId, p_ready: input.ready })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
