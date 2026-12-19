import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Diners have no account. Every diner call is checked here against the table visit's secret
// token before anything is read or written.

export class DinerError extends Error {}

function code(error: { message: string } | null): never | void {
  if (error) throw new DinerError(error.message);
}

export async function fetchTableInfo(slug: string, qrToken: string) {
  const { data, error } = await supabaseAdmin
    .from("qr_tokens")
    .select("active, table:dining_tables(id, label, ordering_enabled, restaurant:restaurants(name, slug, logo_url))")
    .eq("token", qrToken)
    .maybeSingle();
  code(error);
  const table = data?.table;
  if (!data?.active || !table || table.restaurant?.slug !== slug) throw new DinerError("INVALID_QR");
  const session = await supabaseAdmin
    .from("table_sessions")
    .select("opened_by_staff, expires_at")
    .eq("table_id", table.id)
    .eq("status", "open")
    .maybeSingle();
  code(session.error);
  return {
    restaurantName: table.restaurant.name,
    logoUrl: table.restaurant.logo_url,
    tableLabel: table.label,
    orderingEnabled: table.ordering_enabled,
    needsPin: !(session.data?.opened_by_staff && new Date(session.data.expires_at).getTime() > Date.now()),
  };
}

export async function joinSession(slug: string, qrToken: string, pin: string) {
  const { data, error } = await supabaseAdmin.rpc("diner_join_session", { p_slug: slug, p_qr_token: qrToken, p_pin: pin });
  code(error);
  const row = data?.[0];
  if (!row) throw new DinerError("INVALID_QR");
  return { sessionId: row.session_id, dinerToken: row.diner_token };
}

async function verify(sessionId: string, dinerToken: string) {
  const { data, error } = await supabaseAdmin
    .from("table_sessions")
    .select("id, restaurant_id, table_id, status, expires_at, diner_token")
    .eq("id", sessionId)
    .maybeSingle();
  code(error);
  if (!data || data.diner_token !== dinerToken) throw new DinerError("SESSION_CLOSED");
  return data;
}

export async function fetchSessionState(sessionId: string, dinerToken: string) {
  const session = await verify(sessionId, dinerToken);
  const rid = session.restaurant_id;
  const [restaurant, table, categories, items, orders, requests, bill, online] = await Promise.all([
    supabaseAdmin.from("restaurants").select("name, logo_url, address, phone, gstin, tax_rate").eq("id", rid).single(),
    supabaseAdmin.from("dining_tables").select("label").eq("id", session.table_id).single(),
    supabaseAdmin.from("menu_categories").select("id, name, sort_order").eq("restaurant_id", rid).order("sort_order"),
    supabaseAdmin
      .from("menu_items")
      .select(
        "id, category_id, name, description, price_paise, image_url, is_veg, is_available, is_popular, is_recommended, sort_order, variants:menu_item_variants(id, name, price_paise, sort_order), addons:menu_item_addons(id, name, price_paise, sort_order)",
      )
      .eq("restaurant_id", rid)
      .eq("archived", false)
      .order("sort_order"),
    supabaseAdmin
      .from("orders")
      .select("id, order_number, status, subtotal_paise, created_at, items:order_items(id, name, variant_name, addons, quantity, line_total_paise, instructions)")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false }),
    supabaseAdmin.from("service_requests").select("id, type, status").eq("session_id", sessionId).neq("status", "completed"),
    supabaseAdmin
      .from("bills")
      .select("bill_number, status, subtotal_paise, tax_rate, tax_paise, total_paise, paid_at, online_channel, items:bill_items(id, name, quantity, line_total_paise), payments(method)")
      .eq("session_id", sessionId)
      .maybeSingle(),
    // The code is shown only to the diner who holds this visit's token.
    supabaseAdmin.from("online_payments").select("code, channel, status").eq("session_id", sessionId).maybeSingle(),
  ]);
  for (const r of [restaurant, table, categories, items, orders, requests, bill, online]) code(r.error);
  const open = session.status === "open" && new Date(session.expires_at).getTime() > Date.now();
  return {
    open,
    restaurant: {
      name: restaurant.data?.name ?? "",
      logoUrl: restaurant.data?.logo_url ?? null,
      address: restaurant.data?.address ?? "",
      phone: restaurant.data?.phone ?? "",
      gstin: restaurant.data?.gstin ?? "",
      taxRate: Number(restaurant.data?.tax_rate ?? 0),
    },
    tableLabel: table.data?.label ?? "",
    categories: (categories.data ?? []).map((c) => ({ id: c.id, name: c.name })),
    items: (items.data ?? []).map((i) => ({
      id: i.id,
      categoryId: i.category_id,
      name: i.name,
      description: i.description,
      pricePaise: i.price_paise,
      imageUrl: i.image_url,
      isVeg: i.is_veg,
      isAvailable: i.is_available,
      isPopular: i.is_popular,
      isRecommended: i.is_recommended,
      variants: [...i.variants].sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ id: v.id, name: v.name, pricePaise: v.price_paise })),
      addons: [...i.addons].sort((a, b) => a.sort_order - b.sort_order).map((a) => ({ id: a.id, name: a.name, pricePaise: a.price_paise })),
    })),
    orders: (orders.data ?? []).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      subtotalPaise: o.subtotal_paise,
      createdAt: o.created_at,
      items: o.items.map((it) => ({
        id: it.id,
        name: it.name,
        variantName: it.variant_name,
        addons: Array.isArray(it.addons) ? it.addons.map((a) => String((a as { name?: unknown } | null)?.name ?? "")) : [],
        quantity: it.quantity,
        lineTotalPaise: it.line_total_paise,
        instructions: it.instructions,
      })),
    })),
    requests: (requests.data ?? []).map((r) => ({ id: r.id, type: r.type, status: r.status })),
    bill: bill.data
      ? {
          billNumber: bill.data.bill_number,
          status: bill.data.status,
          subtotalPaise: bill.data.subtotal_paise,
          taxRate: Number(bill.data.tax_rate),
          taxPaise: bill.data.tax_paise,
          totalPaise: bill.data.total_paise,
          paidAt: bill.data.paid_at,
          method: bill.data.payments[0]?.method ?? null,
          channel: bill.data.online_channel,
          onlineCode: online.data?.status === "awaiting" ? online.data.code : null,
          items: bill.data.items.map((b) => ({ id: b.id, name: b.name, quantity: b.quantity, lineTotalPaise: b.line_total_paise })),
        }
      : null,
  };
}

export interface DinerOrderLine {
  menu_item_id: string;
  variant_id: string | null;
  addon_ids: string[];
  quantity: number;
  instructions: string;
}

export async function placeOrder(sessionId: string, dinerToken: string, lines: DinerOrderLine[], key: string, note: string) {
  await verify(sessionId, dinerToken);
  const { data, error } = await supabaseAdmin.rpc("diner_place_order", {
    p_session: sessionId,
    p_items: lines as unknown as never,
    p_key: key,
    p_note: note,
  });
  code(error);
  return { orderId: data as string };
}

export async function createRequest(sessionId: string, dinerToken: string, type: "waiter" | "water" | "bill") {
  await verify(sessionId, dinerToken);
  const { error } = await supabaseAdmin.rpc("diner_create_request", { p_session: sessionId, p_type: type });
  code(error);
  return {};
}

export async function payOnline(sessionId: string, dinerToken: string, channel: string) {
  await verify(sessionId, dinerToken);
  // Demo payment: no payment provider is called and no money moves. The bill stays unpaid
  // until a cashier, manager or owner enters the code returned here.
  const { data, error } = await supabaseAdmin.rpc("diner_pay_online", { p_session: sessionId, p_channel: channel });
  code(error);
  return { code: data as string };
}
