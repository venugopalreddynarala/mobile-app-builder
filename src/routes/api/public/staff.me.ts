import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Role } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: z.object({
          name: z.string(),
          restaurants: z.array(z.object({ id: z.uuid(), name: z.string(), role: Role, taxRate: z.number() })),
        }),
        handler: async ({ supabase, userId }) => {
          check((await supabase.rpc("accept_invites")).error);
          const [profile, memberships] = await Promise.all([
            supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
            supabase.from("restaurant_memberships").select("role, restaurant:restaurants(id, name, tax_rate)").eq("user_id", userId).order("created_at"),
          ]);
          check(profile.error);
          check(memberships.error);
          return {
            name: profile.data?.full_name ?? "",
            restaurants: (memberships.data ?? []).flatMap((m) =>
              m.restaurant ? [{ id: m.restaurant.id, name: m.restaurant.name, role: m.role, taxRate: Number(m.restaurant.tax_rate) }] : [],
            ),
          };
        },
      }),
    ),
  },
});
