const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Your role doesn't allow this action.",
  SESSION_CLOSED: "This table's visit has ended. Ask your waiter to open the table again.",
  SESSION_EXPIRED: "This table's visit has expired. Ask your waiter for help.",
  SESSION_HAS_ORDERS: "This table has orders. Settle the bill to close it.",
  INVALID_PIN: "That PIN isn't right. Check the PIN with your waiter.",
  INVALID_QR: "This QR code is no longer valid. Ask your waiter for a new one.",
  ORDERING_DISABLED: "Ordering is switched off for this table right now.",
  ITEM_UNAVAILABLE: "is out of stock. Remove it to place your order.",
  ITEM_NOT_FOUND: "An item in your cart is no longer on the menu.",
  EMPTY_ORDER: "Add at least one item first.",
  INVALID_QUANTITY: "Choose a quantity between 1 and 50.",
  INVALID_TRANSITION: "This order has already moved on. Refresh to see its latest status.",
  REQUEST_PENDING: "We've already told the staff. Someone is on the way.",
  ALREADY_PAID: "This bill is already paid.",
  ORDERS_IN_PROGRESS: "Some orders are not served yet. Serve or cancel them before taking payment.",
  ORDERS_NOT_SERVED: "You can pay online once all your orders are served.",
  INVALID_METHOD: "Choose how you'd like to pay.",
  BILL_PAID_ONLINE: "This bill is already paid online. Show your code to the cashier to finish.",
  NO_ONLINE_PAYMENT: "This bill has no online payment waiting to be verified.",
  INVALID_CODE: "That code doesn't match. Check the 4-digit code on the diner's phone.",
  BILL_CHANGED: "The bill changed after the online payment. Settle it at the counter.",
  EMPTY_BILL: "There is nothing to pay on this bill.",
  INVALID_NAME: "Enter a restaurant name of at least 2 characters.",
  INVALID_TAX: "Tax rate must be between 0 and 100.",
};

export function errorCode(error: unknown): string {
  const message =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : "";
  const match = /^([A-Z_]+)(?::(.*))?$/.exec(message.trim());
  return match?.[1] ?? "";
}

export function friendlyError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const message =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : "";
  const match = /^([A-Z_]+)(?::(.*))?$/.exec(message.trim());
  const code = match?.[1];
  if (!code) return fallback;
  const text = MESSAGES[code];
  if (!text) return fallback;
  if (code === "ITEM_UNAVAILABLE") return `${match?.[2]?.trim() || "An item"} ${text}`;
  return text;
}
