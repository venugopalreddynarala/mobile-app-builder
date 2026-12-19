import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Ok } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/online-payments")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "verifyOnlinePayment",
        input: z.object({ billId: z.uuid(), code: z.string().regex(/^\d{4}$/) }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_verify_online_payment", { p_bill: input.billId, p_code: input.code })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
