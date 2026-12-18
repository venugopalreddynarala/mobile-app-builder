import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/tables")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setTableOpen",
        input: z.object({ tableId: z.uuid(), open: z.boolean(), sessionId: z.uuid().optional() }),
        output: z.object({ sessionId: z.uuid().nullable() }),
        handler: async ({ input, supabase }) => {
          if (input.open) {
            const { data, error } = await supabase.rpc("staff_open_table", { p_table: input.tableId });
            check(error);
            return { sessionId: data ?? null };
          }
          if (input.sessionId) check((await supabase.rpc("staff_close_session", { p_session: input.sessionId })).error);
          return { sessionId: null };
        },
      }),
    ),
  },
});
