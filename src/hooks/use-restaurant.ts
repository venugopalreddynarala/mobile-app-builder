import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

const appRoute = getRouteApi("/_authenticated/app");

// The restaurant the signed-in person is working in, and their role there.
export function useRestaurant() {
  const { membership, userId } = appRoute.useRouteContext();
  const role = membership.role;
  return {
    restaurant: membership.restaurant,
    role,
    userId,
    canManage: role === "owner" || role === "manager",
  };
}

// Refreshes this restaurant's screens when orders, requests or table visits change.
export function useRestaurantLive(restaurantId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ring = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["r", restaurantId] }), 250);
    };
    const filter = `restaurant_id=eq.${restaurantId}`;
    const channel = supabase
      .channel(`restaurant-${restaurantId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter }, ring)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter }, ring)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "service_requests", filter }, ring)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "service_requests", filter }, ring)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "table_sessions", filter }, ring)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "table_sessions", filter }, ring)
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, restaurantId]);
}

export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
