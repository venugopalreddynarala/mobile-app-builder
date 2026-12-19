import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "@/integrations/supabase/types";

// Runs the real rules in the database against the demo café. Needs the backend keys and the
// demo accounts' password (SMARTQR_DEMO_PASSWORD); without them the suite is skipped.
const url = process.env["SUPABASE_URL"];
const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const publicKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
const password = process.env["SMARTQR_DEMO_PASSWORD"];
const ready = Boolean(url && serviceKey && publicKey && password);

const RESTAURANT = "11111111-1111-4111-8111-111111111111";
const CAPPUCCINO = "44444444-0000-4000-8000-000000000001";
const PIZZA = "44444444-0000-4000-8000-000000000006";
// A free table of the demo café; set SMARTQR_TEST_TABLE when T6 is in use.
const TABLE = process.env["SMARTQR_TEST_TABLE"] ?? "T6";
const BROWNIE = "44444444-0000-4000-8000-000000000009";
type Client = SupabaseClient<Database>;

describe.skipIf(!ready)("restaurant rules in the database", { timeout: 60_000 }, () => {
  let admin: Client;
  const staff: Record<string, Client> = {};
  let tableId = "";
  let token = "";
  let pin = "";
  let sessionId = "";
  let orderId = "";
  let outsiderId = "";
  const key = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  const client = () => createClient<Database>(url!, publicKey!, { auth: { persistSession: false, autoRefreshToken: false } });

  beforeAll(async () => {
    admin = createClient<Database>(url!, serviceKey!, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const role of ["owner", "kitchen", "waiter", "cashier"]) {
      const c = client();
      const { error } = await c.auth.signInWithPassword({ email: `${role}@smartqr-demo.example`, password: password! });
      if (error) throw error;
      staff[role] = c;
    }
    const table = await admin.from("dining_tables").select("id, pin").eq("restaurant_id", RESTAURANT).eq("label", TABLE).single();
    tableId = table.data!.id;
    pin = table.data!.pin;
    const open = await admin.from("table_sessions").select("id").eq("table_id", tableId).eq("status", "open");
    expect(open.data, `table ${TABLE} must be free before the test`).toHaveLength(0);
    const qr = await admin.from("qr_tokens").select("token").eq("table_id", tableId).eq("active", true).single();
    token = qr.data!.token;
  }, 60_000);

  afterAll(async () => {
    if (sessionId) await admin.from("table_sessions").delete().eq("id", sessionId);
    if (outsiderId) await admin.auth.admin.deleteUser(outsiderId);
    await admin.from("menu_items").update({ is_available: true }).eq("id", BROWNIE);
  });

  it("rejects an unknown QR code and a wrong table PIN", async () => {
    const badQr = await admin.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: "x".repeat(64), p_pin: pin });
    expect(badQr.error?.message).toBe("INVALID_QR");
    const wrongPin = pin === "0000" ? "0001" : "0000";
    const badPin = await admin.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: token, p_pin: wrongPin });
    expect(badPin.error?.message).toBe("INVALID_PIN");
  });

  it("keeps diner actions out of reach of signed-in staff and the public", async () => {
    const res = await staff["waiter"]!.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: token, p_pin: pin });
    expect(res.error).not.toBeNull();
  });

  it("prices an order from the menu and adds tax on the bill", async () => {
    const join = await admin.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: token, p_pin: pin });
    expect(join.error).toBeNull();
    sessionId = join.data![0]!.session_id;
    const variants = await admin.from("menu_item_variants").select("id, name").eq("item_id", CAPPUCCINO);
    const addons = await admin.from("menu_item_addons").select("id, name").eq("item_id", CAPPUCCINO);
    const large = variants.data!.find((v) => v.name === "Large")!.id;
    const shot = addons.data!.find((a) => a.name === "Extra shot")!.id;
    const items = [
      { menu_item_id: CAPPUCCINO, variant_id: large, addon_ids: [shot], quantity: 2, instructions: "", unit_price_paise: 1 },
      { menu_item_id: PIZZA, variant_id: null, addon_ids: [], quantity: 1, instructions: "" },
    ];
    const placed = await admin.rpc("diner_place_order", { p_session: sessionId, p_items: items, p_key: key });
    expect(placed.error).toBeNull();
    orderId = placed.data!;
    // Large ₹220 + extra shot ₹40, twice, plus pizza ₹299 = ₹819; 5% tax = ₹40.95.
    const order = await admin.from("orders").select("subtotal_paise, status").eq("id", orderId).single();
    expect(order.data).toEqual({ subtotal_paise: 81900, status: "placed" });
    const bill = await admin.from("bills").select("subtotal_paise, tax_paise, total_paise").eq("session_id", sessionId).single();
    expect(bill.data).toEqual({ subtotal_paise: 81900, tax_paise: 4095, total_paise: 85995 });

    const again = await admin.rpc("diner_place_order", { p_session: sessionId, p_items: items, p_key: key });
    expect(again.data).toBe(orderId);
    const count = await admin.from("orders").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
    expect(count.count).toBe(1);
  });

  it("refuses an out-of-stock item", async () => {
    await admin.from("menu_items").update({ is_available: false }).eq("id", BROWNIE);
    const res = await admin.rpc("diner_place_order", {
      p_session: sessionId,
      p_items: [{ menu_item_id: BROWNIE, variant_id: null, addon_ids: [], quantity: 1, instructions: "" }],
      p_key: `${key}-oos`,
    });
    expect(res.error?.message).toBe("ITEM_UNAVAILABLE:Chocolate Brownie");
    await admin.from("menu_items").update({ is_available: true }).eq("id", BROWNIE);
  });

  it("blocks a second identical service request", async () => {
    const first = await admin.rpc("diner_create_request", { p_session: sessionId, p_type: "water" });
    expect(first.error).toBeNull();
    const second = await admin.rpc("diner_create_request", { p_session: sessionId, p_type: "water" });
    expect(second.error?.message).toBe("REQUEST_PENDING");
  });

  it("moves an order only through allowed steps, by the right role", async () => {
    const skip = await staff["kitchen"]!.rpc("staff_update_order_status", { p_order: orderId, p_status: "ready" });
    expect(skip.error?.message).toContain("INVALID_TRANSITION");
    const wrongRole = await staff["waiter"]!.rpc("staff_update_order_status", { p_order: orderId, p_status: "accepted" });
    expect(wrongRole.error?.message).toBe("FORBIDDEN");
    for (const status of ["accepted", "preparing", "ready"] as const) {
      expect((await staff["kitchen"]!.rpc("staff_update_order_status", { p_order: orderId, p_status: status })).error).toBeNull();
    }
    expect((await staff["kitchen"]!.rpc("staff_update_order_status", { p_order: orderId, p_status: "served" })).error?.message).toBe("FORBIDDEN");
    expect((await staff["waiter"]!.rpc("staff_update_order_status", { p_order: orderId, p_status: "served" })).error).toBeNull();
    const direct = await staff["waiter"]!.from("orders").update({ status: "placed" }).eq("id", orderId).select("id");
    expect(direct.data ?? []).toHaveLength(0);
  });

  it("lets staff carry on with a visit that ran past its 8-hour limit", async () => {
    await admin.from("table_sessions").update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", sessionId);
    const items = [{ menu_item_id: BROWNIE, variant_id: null, addon_ids: [], quantity: 1, instructions: "" }];
    const diner = await admin.rpc("diner_place_order", { p_session: sessionId, p_items: items, p_key: `${key}-late` });
    expect(diner.error?.message).toBe("SESSION_CLOSED");

    const reopened = await staff["waiter"]!.rpc("staff_open_table", { p_table: tableId });
    expect(reopened.error).toBeNull();
    expect(reopened.data).toBe(sessionId);
    const visit = await admin.from("table_sessions").select("expires_at").eq("id", sessionId).single();
    expect(new Date(visit.data!.expires_at).getTime()).toBeGreaterThan(Date.now() + 7 * 3_600_000);
  });

  it("lets only a cashier, manager or owner record a counter payment", async () => {
    const bill = await admin.from("bills").select("id").eq("session_id", sessionId).single();
    const waiter = await staff["waiter"]!.rpc("staff_record_payment", { p_bill: bill.data!.id, p_method: "cash" });
    expect(waiter.error?.message).toBe("FORBIDDEN");
    const cashier = await staff["cashier"]!.rpc("staff_record_payment", { p_bill: bill.data!.id, p_method: "cash" });
    expect(cashier.error).toBeNull();
    const twice = await staff["cashier"]!.rpc("staff_record_payment", { p_bill: bill.data!.id, p_method: "cash" });
    expect(twice.error?.message).toBe("ALREADY_PAID");
    const after = await admin.from("bills").select("status, session:table_sessions(status)").eq("id", bill.data!.id).single();
    expect(after.data).toEqual({ status: "paid", session: { status: "closed" } });
    const payments = await admin.from("payments").select("amount_paise, method").eq("bill_id", bill.data!.id);
    expect(payments.data).toEqual([{ amount_paise: 85995, method: "cash" }]);
    const order = await admin.from("orders").select("status").eq("id", orderId).single();
    expect(order.data?.status).toBe("completed");
  });

  it("closes an online-paid bill only when a cashier, manager or owner enters the diner's code", async () => {
    const joined = await admin.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: token, p_pin: (await admin.from("dining_tables").select("pin").eq("id", tableId).single()).data!.pin });
    const visit = joined.data![0]!.session_id;
    try {
      const line = [{ menu_item_id: CAPPUCCINO, variant_id: null, addon_ids: [], quantity: 1, instructions: "" }];
      const placed = await admin.rpc("diner_place_order", { p_session: visit, p_items: line as never, p_key: `${key}-online`, p_note: "" });
      expect(placed.error).toBeNull();
      const early = await admin.rpc("diner_pay_online", { p_session: visit, p_channel: "upi" });
      expect(early.error?.message).toBe("ORDERS_NOT_SERVED");
      for (const status of ["accepted", "preparing", "ready", "served"] as const) {
        expect((await staff["owner"]!.rpc("staff_update_order_status", { p_order: placed.data!, p_status: status })).error).toBeNull();
      }
      expect((await staff["cashier"]!.rpc("diner_pay_online" as never, { p_session: visit, p_channel: "upi" } as never)).error).not.toBeNull();
      const paid = await admin.rpc("diner_pay_online", { p_session: visit, p_channel: "upi" });
      expect(paid.data).toMatch(/^\d{4}$/);
      const again = await admin.rpc("diner_pay_online", { p_session: visit, p_channel: "card" });
      expect(again.data).toBe(paid.data);
      const more = await admin.rpc("diner_place_order", { p_session: visit, p_items: line as never, p_key: `${key}-online-2`, p_note: "" });
      expect(more.error?.message).toBe("BILL_PAID_ONLINE");

      const bill = await admin.from("bills").select("id, status, total_paise").eq("session_id", visit).single();
      expect(bill.data?.status).toBe("open");
      const hidden = await staff["owner"]!.from("online_payments").select("code");
      expect(hidden.data ?? []).toHaveLength(0);
      const wrong = paid.data === "0000" ? "0001" : "0000";
      expect((await staff["cashier"]!.rpc("staff_verify_online_payment", { p_bill: bill.data!.id, p_code: wrong })).error?.message).toBe("INVALID_CODE");
      expect((await staff["waiter"]!.rpc("staff_verify_online_payment", { p_bill: bill.data!.id, p_code: paid.data! })).error?.message).toBe("FORBIDDEN");
      expect((await admin.from("bills").select("status").eq("id", bill.data!.id).single()).data?.status).toBe("open");
      expect((await staff["cashier"]!.rpc("staff_verify_online_payment", { p_bill: bill.data!.id, p_code: paid.data! })).error).toBeNull();
      const after = await admin.from("bills").select("status, session:table_sessions(status), payments(amount_paise, method)").eq("id", bill.data!.id).single();
      expect(after.data).toEqual({ status: "paid", session: { status: "closed" }, payments: [{ amount_paise: bill.data!.total_paise, method: "online" }] });
    } finally {
      await admin.from("table_sessions").delete().eq("id", visit);
    }
  });

  it("stops the old QR code working once a new one is made", async () => {
    const res = await staff["owner"]!.rpc("staff_regenerate_qr", { p_table: tableId });
    expect(res.error).toBeNull();
    const fresh = await admin.from("dining_tables").select("pin").eq("id", tableId).single();
    const old = await admin.rpc("diner_join_session", { p_slug: "chai-and-crumb", p_qr_token: token, p_pin: fresh.data!.pin });
    expect(old.error?.message).toBe("INVALID_QR");
    const waiter = await staff["waiter"]!.rpc("staff_regenerate_qr", { p_table: tableId });
    expect(waiter.error?.message).toBe("FORBIDDEN");
  });

  it("hides one restaurant's data from people outside it", async () => {
    const email = `outsider-${Date.now()}@smartqr-demo.example`;
    const created = await admin.auth.admin.createUser({ email, password: password!, email_confirm: true });
    outsiderId = created.data.user!.id;
    const outsider = client();
    await outsider.auth.signInWithPassword({ email, password: password! });
    for (const table of ["restaurants", "orders", "bills", "dining_tables", "menu_items", "qr_tokens"] as const) {
      const res = await outsider.from(table).select("id").limit(5);
      expect(res.data ?? [], table).toHaveLength(0);
    }
    const pay = await outsider.rpc("staff_update_order_status", { p_order: orderId, p_status: "cancelled" });
    expect(pay.error?.message).toBe("FORBIDDEN");
    const anon = await client().from("orders").select("id").limit(1);
    expect(anon.data ?? []).toHaveLength(0);
  });
});
