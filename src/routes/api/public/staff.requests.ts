import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Ok } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/requests")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "updateServiceRequest",
        input: z.object({ requestId: z.uuid(), status: z.enum(["acknowledged", "completed"]) }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_update_request", { p_request: input.requestId, p_status: input.status })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
