import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Bill, Ok, RestaurantInput, iso } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/bills")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBills",
        input: RestaurantInput,
        output: z.object({ bills: z.array(Bill) }),
        handler: async ({ input, supabase }) => {
          const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
          const { data, error } = await supabase
            .from("bills")
            .select("id, bill_number, status, subtotal_paise, tax_rate, tax_paise, total_paise, paid_at, online_paid_at, online_channel, created_at, items:bill_items(id, name, quantity, line_total_paise), table:dining_tables(label), payments(method)")
            .eq("restaurant_id", input.restaurantId)
            .gt("total_paise", 0)
            .or(`status.eq.open,paid_at.gte.${since}`)
            .order("created_at", { ascending: false })
            .limit(100);
          check(error);
          return {
            bills: (data ?? []).map((b) => ({
              id: b.id,
              billNumber: b.bill_number,
              tableLabel: b.table?.label ?? "?",
              status: b.status,
              subtotalPaise: b.subtotal_paise,
              taxRate: Number(b.tax_rate),
              taxPaise: b.tax_paise,
              totalPaise: b.total_paise,
              paidAt: b.paid_at ? iso(b.paid_at) : null,
              paymentMethod: b.payments[0]?.method ?? null,
              onlinePaidAt: b.online_paid_at ? iso(b.online_paid_at) : null,
              onlineChannel: b.online_channel,
              items: b.items.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, lineTotalPaise: i.line_total_paise })),
            })),
          };
        },
      }),
      apiPost({
        name: "recordPayment",
        input: z.object({ billId: z.uuid(), method: z.enum(["cash", "card"]) }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_record_payment", { p_bill: input.billId, p_method: input.method })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
