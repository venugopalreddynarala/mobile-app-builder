import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { StaffRole } from "@/lib/rules";

type Tables = Database["public"]["Tables"];
export type Restaurant = Tables["restaurants"]["Row"];
export type MenuCategory = Tables["menu_categories"]["Row"];
export type MenuItem = Tables["menu_items"]["Row"];
export type MenuVariant = Tables["menu_item_variants"]["Row"];
export type MenuAddon = Tables["menu_item_addons"]["Row"];
export type DiningTable = Tables["dining_tables"]["Row"];
export type OrderRow = Tables["orders"]["Row"];
export type OrderItemRow = Tables["order_items"]["Row"];
export type ServiceRequest = Tables["service_requests"]["Row"];
export type Bill = Tables["bills"]["Row"];
export type BillItem = Tables["bill_items"]["Row"];
export type Payment = Tables["payments"]["Row"];

export interface Membership {
  role: StaffRole;
  restaurant: Restaurant;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export const membershipsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["memberships", userId],
    queryFn: async (): Promise<Membership[]> => {
      const { data, error } = await supabase
        .from("restaurant_memberships")
        .select("role, restaurant:restaurants(*)")
        .eq("user_id", userId)
        .order("created_at");
      fail(error);
      return (data ?? []).flatMap((row) => (row.restaurant ? [{ role: row.role, restaurant: row.restaurant }] : []));
    },
  });

export interface Overview {
  revenue_paise: number;
  orders_today: number;
  active_orders: number;
  occupied_tables: number;
  total_tables: number;
  pending_bills: number;
  pending_paise: number;
  avg_order_paise: number;
}

export const overviewQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "overview"],
    queryFn: async (): Promise<Overview> => {
      const { data, error } = await supabase.rpc("restaurant_overview", { p_restaurant: restaurantId });
      fail(error);
      return data as unknown as Overview;
    },
    refetchInterval: 30_000,
  });

export type BoardOrder = OrderRow & { items: OrderItemRow[]; table: { label: string } | null };

export const boardOrdersQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "orders"],
    queryFn: async (): Promise<BoardOrder[]> => {
      const since = new Date(Date.now() - 18 * 3600 * 1000).toISOString();
      const { data, error } = await supabase
        .from("orders")
        .select("*, items:order_items(*), table:dining_tables(label)")
        .eq("restaurant_id", restaurantId)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(300);
      fail(error);
      return (data ?? []) as BoardOrder[];
    },
    refetchInterval: 20_000,
  });

export type TableWithState = DiningTable & {
  qr: { token: string } | null;
  session: { id: string; opened_at: string; opened_by_staff: boolean } | null;
};

export const tablesQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "tables"],
    queryFn: async (): Promise<TableWithState[]> => {
      const [tables, tokens, sessions] = await Promise.all([
        supabase.from("dining_tables").select("*").eq("restaurant_id", restaurantId).order("label"),
        supabase.from("qr_tokens").select("table_id, token").eq("restaurant_id", restaurantId).eq("active", true),
        supabase
          .from("table_sessions")
          .select("id, table_id, opened_at, opened_by_staff")
          .eq("restaurant_id", restaurantId)
          .eq("status", "open"),
      ]);
      fail(tables.error);
      fail(tokens.error);
      fail(sessions.error);
      return (tables.data ?? [])
        .map((table) => {
          const qr = tokens.data?.find((t) => t.table_id === table.id);
          const session = sessions.data?.find((s) => s.table_id === table.id);
          return {
            ...table,
            qr: qr ? { token: qr.token } : null,
            session: session
              ? { id: session.id, opened_at: session.opened_at, opened_by_staff: session.opened_by_staff }
              : null,
          };
        })
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    },
    refetchInterval: 20_000,
  });

export type RequestWithTable = ServiceRequest & { table: { label: string } | null };

export const requestsQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "requests"],
    queryFn: async (): Promise<RequestWithTable[]> => {
      const { data, error } = await supabase
        .from("service_requests")
        .select("*, table:dining_tables(label)")
        .eq("restaurant_id", restaurantId)
        .neq("status", "completed")
        .order("created_at");
      fail(error);
      return (data ?? []) as RequestWithTable[];
    },
    refetchInterval: 20_000,
  });

export interface MenuData {
  categories: MenuCategory[];
  items: (MenuItem & { variants: MenuVariant[]; addons: MenuAddon[] })[];
}

export const menuQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "menu"],
    queryFn: async (): Promise<MenuData> => {
      const [categories, items] = await Promise.all([
        supabase.from("menu_categories").select("*").eq("restaurant_id", restaurantId).order("sort_order").order("name"),
        supabase
          .from("menu_items")
          .select("*, variants:menu_item_variants(*), addons:menu_item_addons(*)")
          .eq("restaurant_id", restaurantId)
          .eq("archived", false)
          .order("sort_order")
          .order("name"),
      ]);
      fail(categories.error);
      fail(items.error);
      return { categories: categories.data ?? [], items: (items.data ?? []) as MenuData["items"] };
    },
  });

export interface StaffData {
  members: { id: string; user_id: string; role: StaffRole; name: string }[];
  invites: Tables["staff_invites"]["Row"][];
}

export const staffQuery = (restaurantId: string, canSeeInvites: boolean) =>
  queryOptions({
    queryKey: ["r", restaurantId, "staff", canSeeInvites],
    queryFn: async (): Promise<StaffData> => {
      const members = await supabase
        .from("restaurant_memberships")
        .select("id, user_id, role, profile:profiles(full_name)")
        .eq("restaurant_id", restaurantId)
        .order("created_at");
      fail(members.error);
      const invites = canSeeInvites
        ? await supabase
            .from("staff_invites")
            .select("*")
            .eq("restaurant_id", restaurantId)
            .is("accepted_at", null)
            .order("created_at")
        : { data: [], error: null };
      fail(invites.error);
      return {
        members: (members.data ?? []).map((m) => ({
          id: m.id,
          user_id: m.user_id,
          role: m.role,
          name: m.profile?.full_name || "Team member",
        })),
        invites: invites.data ?? [],
      };
    },
  });

export type BillWithDetails = Bill & {
  items: BillItem[];
  table: { label: string } | null;
  payments: Payment[];
};

export const billsQuery = (restaurantId: string) =>
  queryOptions({
    queryKey: ["r", restaurantId, "bills"],
    queryFn: async (): Promise<BillWithDetails[]> => {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { data, error } = await supabase
        .from("bills")
        .select("*, items:bill_items(*), table:dining_tables(label), payments(*)")
        .eq("restaurant_id", restaurantId)
        .or(`status.eq.open,paid_at.gte.${since}`)
        .order("created_at", { ascending: false })
        .limit(200);
      fail(error);
      return (data ?? []) as BillWithDetails[];
    },
    refetchInterval: 20_000,
  });

// Uploads an image into the restaurant's private folder and returns a long-lived link to it.
export async function uploadRestaurantImage(restaurantId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${restaurantId}/${crypto.randomUUID()}.${ext}`;
  const upload = await supabase.storage.from("restaurant-media").upload(path, file, { contentType: file.type });
  if (upload.error) throw new Error(upload.error.message);
  const signed = await supabase.storage.from("restaurant-media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error) throw new Error(signed.error.message);
  return signed.data.signedUrl;
}
