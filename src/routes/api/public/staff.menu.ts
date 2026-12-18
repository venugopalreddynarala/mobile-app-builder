import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { MenuItem, Ok, RestaurantInput } from "@/lib/api-schemas/staff";
import { check } from "@/lib/api-staff.server";

export const Route = createFileRoute("/api/public/staff/menu")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getStaffMenu",
        input: RestaurantInput,
        output: z.object({ items: z.array(MenuItem) }),
        handler: async ({ input, supabase, request }) => {
          const { data, error } = await supabase
            .from("menu_items")
            .select("id, name, price_paise, image_url, is_veg, is_available, sort_order, category:menu_categories(name, sort_order), variants:menu_item_variants(id, name, price_paise, sort_order)")
            .eq("restaurant_id", input.restaurantId)
            .eq("archived", false)
            .order("sort_order");
          check(error);
          const origin = process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin;
          return {
            items: (data ?? [])
              .sort((a, b) => (a.category?.sort_order ?? 0) - (b.category?.sort_order ?? 0) || a.sort_order - b.sort_order)
              .map((i) => ({
                id: i.id,
                categoryName: i.category?.name ?? "",
                name: i.name,
                pricePaise: i.price_paise,
                imageUrl: i.image_url ? (i.image_url.startsWith("/") ? `${origin}${i.image_url}` : i.image_url) : null,
                isVeg: i.is_veg,
                isAvailable: i.is_available,
                variants: [...i.variants].sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ id: v.id, name: v.name, pricePaise: v.price_paise })),
              })),
          };
        },
      }),
      apiPost({
        name: "setItemAvailability",
        input: z.object({ itemId: z.uuid(), available: z.boolean() }),
        output: Ok,
        handler: async ({ input, supabase }) => {
          check((await supabase.rpc("staff_set_item_availability", { p_item: input.itemId, p_available: input.available })).error);
          return { ok: true as const };
        },
      }),
    ),
  },
});
