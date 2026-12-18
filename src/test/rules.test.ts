import { describe, expect, it } from "vitest";

import { friendlyError } from "@/lib/errors";
import { canTransition, computeTotals, formatINR, roleCanSetStatus } from "@/lib/rules";

describe("bill totals", () => {
  it("adds tax as a percentage of the subtotal", () => {
    // Cappuccino ₹180 + Margherita Pizza ₹299 at 5% tax.
    expect(computeTotals([{ unitPricePaise: 18000, quantity: 1 }, { unitPricePaise: 29900, quantity: 1 }], 5)).toEqual({
      subtotalPaise: 47900,
      taxPaise: 2395,
      totalPaise: 50295,
    });
  });

  it("multiplies by quantity and rounds tax to the nearest paisa", () => {
    expect(computeTotals([{ unitPricePaise: 15000, quantity: 3 }], 12.5).taxPaise).toBe(5625);
    expect(computeTotals([{ unitPricePaise: 333, quantity: 1 }], 5).taxPaise).toBe(17);
  });

  it("formats rupees the Indian way", () => {
    expect(formatINR(18000)).toBe("₹180");
    expect(formatINR(12345650)).toBe("₹1,23,456.50");
  });
});

describe("order status rules", () => {
  it("follows Placed, Accepted, Preparing, Ready, Served, Completed", () => {
    expect(canTransition("placed", "accepted")).toBe(true);
    expect(canTransition("accepted", "preparing")).toBe(true);
    expect(canTransition("preparing", "ready")).toBe(true);
    expect(canTransition("ready", "served")).toBe(true);
    expect(canTransition("served", "completed")).toBe(true);
  });

  it("refuses skipped or backwards steps and changes after the end", () => {
    expect(canTransition("placed", "ready")).toBe(false);
    expect(canTransition("ready", "preparing")).toBe(false);
    expect(canTransition("ready", "cancelled")).toBe(false);
    expect(canTransition("completed", "served")).toBe(false);
    expect(canTransition("cancelled", "accepted")).toBe(false);
  });

  it("lets the kitchen prepare, the waiter serve and nobody else", () => {
    expect(roleCanSetStatus("kitchen", "ready")).toBe(true);
    expect(roleCanSetStatus("waiter", "served")).toBe(true);
    expect(roleCanSetStatus("waiter", "accepted")).toBe(false);
    expect(roleCanSetStatus("kitchen", "served")).toBe(false);
    expect(roleCanSetStatus("cashier", "ready")).toBe(false);
  });
});

describe("messages", () => {
  it("names the out-of-stock item", () => {
    expect(friendlyError("ITEM_UNAVAILABLE:Chocolate Brownie")).toBe("Chocolate Brownie is out of stock. Remove it to place your order.");
  });
});
